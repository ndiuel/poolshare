import { useCallback } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useQueryClient } from '@tanstack/react-query';
import type { Side } from '@/core';
import type { PoolView } from '@/data/selectors';
import { useDemoStore, type CreatePoolInput } from '@/data/demoState';
import { useActiveWallet } from '@/wallet/useActiveWallet';
import { useOnChain } from '@/data/chainHooks';
import {
  claimChain,
  createChainPool,
  finalizeChainTickets,
  joinChainPool,
  lockChainPool,
  purchaseChainPass,
  recordChainOutcome,
  type WalletLike,
} from '@/chain/poolshare';

export type ActionResult =
  | { ok: true; poolId?: string }
  | { ok: false; error: string };

function errorMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof (error as { message?: string })?.message === 'string'
        ? String((error as { message?: string }).message)
        : (error as { logs?: string[] })?.logs?.at(-1) ?? 'Transaction failed';
  const message = raw.slice(0, 220);
  if (/recent blockhash|blockhash not found/i.test(message)) {
    return 'Could not get a recent blockhash. Make sure your wallet is on the same network and retry.';
  }
  if (/not confirmed in/i.test(message)) {
    return 'Transaction sent but confirmation timed out. Check My pools before retrying.';
  }
  return message;
}

/**
 * One action surface for both modes. Demo mode mutates the local repository;
 * live mode signs transactions against the deployed escrow program.
 */
export function usePoolActions() {
  const onChain = useOnChain();
  const { connection } = useConnection();
  const wallet = useWallet();
  const { address } = useActiveWallet();
  const queryClient = useQueryClient();

  const demoCreate = useDemoStore((store) => store.create);
  const demoJoin = useDemoStore((store) => store.join);
  const demoClaim = useDemoStore((store) => store.claim);

  const walletCtx: WalletLike | null =
    wallet.publicKey && wallet.signTransaction && wallet.signAllTransactions
      ? {
          publicKey: wallet.publicKey,
          signTransaction: wallet.signTransaction as WalletLike['signTransaction'],
          signAllTransactions:
            wallet.signAllTransactions as WalletLike['signAllTransactions'],
        }
      : null;

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['chain', 'snapshot'] });
    queryClient.invalidateQueries({ queryKey: ['chain', 'config'] });
    if (wallet.publicKey) {
      queryClient.invalidateQueries({
        queryKey: ['chain', 'pass', wallet.publicKey.toBase58()],
      });
    }
  }, [queryClient, wallet.publicKey]);

  const create = useCallback(
    async (input: CreatePoolInput): Promise<ActionResult> => {
      if (!onChain) return demoCreate(input);
      if (!walletCtx) return { ok: false, error: 'Connect a wallet to create a pool' };
      try {
        const poolId = await createChainPool(connection, walletCtx, {
          name: input.name,
          description: input.description,
          entryFee: input.entryFee,
          maxParticipants: input.maxParticipants,
          entryDeadline: input.entryDeadline,
          markets: input.markets,
        });
        invalidate();
        return { ok: true, poolId };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    },
    [onChain, walletCtx, connection, demoCreate, invalidate],
  );

  const join = useCallback(
    async (view: PoolView, picks: Side[]): Promise<ActionResult> => {
      if (!onChain) {
        if (!address) return { ok: false, error: 'Connect a wallet' };
        return demoJoin(view.pool.id, address, picks);
      }
      if (!walletCtx) return { ok: false, error: 'Connect a wallet to join' };
      try {
        await joinChainPool(connection, walletCtx, view.pool.id, picks);
        invalidate();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    },
    [onChain, address, walletCtx, connection, demoJoin, invalidate],
  );

  const claim = useCallback(
    async (view: PoolView, ticketId: string): Promise<ActionResult> => {
      const ticket = view.tickets.find((entry) => entry.id === ticketId) ?? view.myTicket;
      if (!onChain) {
        if (!ticket) return { ok: false, error: 'Ticket not found' };
        return demoClaim(ticket.id, view.myPayout ?? 0n);
      }
      if (!walletCtx) return { ok: false, error: 'Connect a wallet to claim' };
      if (!ticket?.address) return { ok: false, error: 'Ticket not found on-chain' };
      try {
        await claimChain(connection, walletCtx, view.pool.id, ticket.address);
        invalidate();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    },
    [onChain, walletCtx, connection, demoClaim, invalidate],
  );

  const purchasePass = useCallback(async (): Promise<ActionResult> => {
    if (!onChain) return { ok: true };
    if (!walletCtx) return { ok: false, error: 'Connect a wallet' };
    try {
      await purchaseChainPass(connection, walletCtx);
      invalidate();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    }
  }, [onChain, walletCtx, connection, invalidate]);

  const recordOutcome = useCallback(
    async (view: PoolView, legIndex: number): Promise<ActionResult> => {
      if (!onChain) return { ok: false, error: 'Not an on-chain pool' };
      if (!walletCtx) return { ok: false, error: 'Connect a wallet' };
      const leg = view.pool.legs[legIndex];
      if (!leg) return { ok: false, error: 'Leg not found' };
      try {
        await recordChainOutcome(
          connection,
          walletCtx,
          view.pool.id,
          legIndex,
          leg.marketAddress,
        );
        invalidate();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    },
    [onChain, walletCtx, connection, invalidate],
  );

  const finalize = useCallback(
    async (view: PoolView): Promise<ActionResult> => {
      if (!onChain) return { ok: false, error: 'Not an on-chain pool' };
      if (!walletCtx) return { ok: false, error: 'Connect a wallet' };
      const addresses = view.tickets
        .filter((ticket) => ticket.address && !ticket.finalized)
        .map((ticket) => ticket.address!);
      if (addresses.length === 0) return { ok: true };
      try {
        await finalizeChainTickets(connection, walletCtx, view.pool.id, addresses);
        invalidate();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    },
    [onChain, walletCtx, connection, invalidate],
  );

  const lock = useCallback(
    async (view: PoolView): Promise<ActionResult> => {
      if (!onChain) return { ok: false, error: 'Not an on-chain pool' };
      if (!walletCtx) return { ok: false, error: 'Connect a wallet' };
      try {
        await lockChainPool(connection, walletCtx, view.pool.id);
        invalidate();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    },
    [onChain, walletCtx, connection, invalidate],
  );

  return { onChain, create, join, claim, purchasePass, recordOutcome, finalize, lock };
}
