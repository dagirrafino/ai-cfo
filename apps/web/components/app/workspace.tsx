'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { buildLedger, type Ledger } from '@/lib/finance/ledger';
import type { Workspace } from '@/lib/finance/types';
import { changeWorkspace, eraseEverything, loadWorkspace } from '@/lib/store/database';

type State =
  | { status: 'loading' | 'empty' }
  | { status: 'error'; message: string }
  | { status: 'ready'; workspace: Workspace };

interface Store {
  state: State;
  /** Applies a change to the stored workspace. False when it could not be saved. */
  change: (update: (current: Workspace) => Workspace) => Promise<boolean>;
  /** Replaces the whole workspace. */
  replace: (workspace: Workspace) => Promise<boolean>;
  erase: () => Promise<boolean>;
}

const StoreContext = createContext<Store | null>(null);
const DataContext = createContext<{ workspace: Workspace; ledger: Ledger } | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const channel = useRef<BroadcastChannel | null>(null);

  const load = useCallback(async () => {
    try {
      const workspace = await loadWorkspace();
      setState(workspace ? { status: 'ready', workspace } : { status: 'empty' });
    } catch {
      setState({
        status: 'error',
        message:
          'Your browser does not allow this site to store data. This can happen in a private window.',
      });
    }
  }, []);

  useEffect(() => {
    void load();
    // Keeps other tabs in step.
    channel.current = new BroadcastChannel('ai-cfo');
    channel.current.onmessage = () => void load();
    return () => channel.current?.close();
  }, [load]);

  const store = useMemo<Store>(() => {
    const save = async (run: () => Promise<State>) => {
      try {
        setState(await run());
        channel.current?.postMessage('changed');
        return true;
      } catch {
        toast.error('That could not be saved. Your browser may be out of storage.');
        return false;
      }
    };
    return {
      state,
      change: (update) =>
        save(async () => ({
          status: 'ready',
          workspace: await changeWorkspace((current) => {
            if (!current) throw new Error('There is no workspace.');
            return update(current);
          }),
        })),
      replace: (workspace) =>
        save(async () => ({ status: 'ready', workspace: await changeWorkspace(() => workspace) })),
      erase: () =>
        save(async () => {
          await eraseEverything();
          return { status: 'empty' };
        }),
    };
  }, [state]);

  const workspace = state.status === 'ready' ? state.workspace : null;
  const data = useMemo(
    () =>
      workspace && {
        workspace,
        ledger: buildLedger(workspace.transactions, workspace.company.balance),
      },
    [workspace],
  );

  return (
    <StoreContext.Provider value={store}>
      <DataContext.Provider value={data}>{children}</DataContext.Provider>
    </StoreContext.Provider>
  );
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore needs a WorkspaceProvider');
  return store;
}

/** The loaded workspace with its figures. Only for pages behind the gate. */
export function useWorkspace() {
  const data = useContext(DataContext);
  const { change } = useStore();
  if (!data) throw new Error('useWorkspace needs a loaded workspace');
  return { ...data, currency: data.workspace.company.currency, change };
}
