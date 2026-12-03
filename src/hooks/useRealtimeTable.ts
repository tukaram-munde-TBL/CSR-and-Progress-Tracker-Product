import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Utility to check for invalid/placeholder IDs
const isInvalidId = (value: any): boolean => {
  if (value === null || typeof value === 'undefined') return true;
  if (typeof value === 'string' && (value.trim() === '' || value.startsWith('no-'))) {
    return true;
  }
  return false;
};

// Generic realtime hook
export function useRealtimeTable<T extends { id: string } = any>(
  table: string,
  options?: { select?: string; column?: string; value?: any }
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Destructure options and create a stable stringified variable for the dependency array
  const { select, column, value } = options || {};
  const stringifiedValue = JSON.stringify(value);

  useEffect(() => {
    // Don’t run query if the filter value is invalid
    if (column && isInvalidId(value)) {
      setData([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    // Abort controller to cancel fetch on unmount
    const controller = new AbortController();
    const { signal } = controller;

    // Initial fetch
    let query = supabase.from(table).select(select || '*');
    if (column && !isInvalidId(value)) {
      if (Array.isArray(value)) {
        query = query.in(column, value);
      } else {
        query = query.eq(column, value);
      }
    }

    query.then(({ data, error }: { data: any, error: any }) => {
      if (signal.aborted) return;
      if (error) {
        console.error(`Error fetching from ${table}:`, error);
        setError(error);
        setData([] as T[]);
      } else {
        setData(((data || []) as unknown) as T[]);
      }
      setLoading(false);
    });

    // Unique channel ID for this subscription
    const channelId = `public:${table}:${column || 'all'}:${stringifiedValue || 'all'}`;

    const channel = supabase
      .channel(channelId)
      .on(
        'postgres_changes' as any,
        { event: '*', schema: 'public', table },
        (payload: any) => {
          const matchesFilter = () => {
            if (!column || isInvalidId(value)) return true;
            const record = (payload.new || payload.old) as any;
            if (!record) return false;
            if (Array.isArray(value)) {
              return value.includes(record[column]);
            }
            return record[column] === value;
          };

          if (matchesFilter()) {
            setData((prev) => {
              if (payload.eventType === 'INSERT') {
                if (prev.some((item) => item.id === payload.new.id)) return prev;
                return [...prev, payload.new as T];
              }
              if (payload.eventType === 'UPDATE') {
                return prev.map((item) => (item.id === payload.new.id ? (payload.new as T) : item));
              }
              if (payload.eventType === 'DELETE') {
                return prev.filter((item) => item.id !== payload.old.id);
              }
              return prev;
            });
          }
        }
      )
      .subscribe();

    return () => {
      controller.abort();
      if ('removeChannel' in supabase) {
        supabase.removeChannel(channel);
      } else {
        // @ts-ignore for backwards compat with old clients
        supabase.removeSubscription(channel);
      }
    };
    // Use the simple, stable variables in the dependency array
  }, [table, select, column, stringifiedValue, value]);

  return { data, loading, error };
}