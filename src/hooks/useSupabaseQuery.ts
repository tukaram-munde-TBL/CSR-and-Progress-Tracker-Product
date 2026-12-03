/* eslint-disable @typescript-eslint/no-unused-vars */
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { PostgrestError } from '@supabase/supabase-js';

// This hook will replace your manual data fetching logic
export const useSupabaseQuery = <T>(
  tableName: string,
  selectQuery: string = '*',
  filters: (query: any) => any = query => query
) => {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let query = supabase.from(tableName).select(selectQuery);
      query = filters(query); // Apply any filters like .eq(), .order(), etc.

      const { data: result, error: fetchError } = await query;

      // This is the centralized error handler for expired tokens
      if (fetchError && fetchError.code === 'PGRST301') {
        // The token has expired. Sign the user out to force a new login.
        await supabase.auth.signOut();
        // We throw a new error to stop execution and show a user-friendly message.
        throw new Error("Your session has expired. Please log in again.");
      }

      if (fetchError) {
        throw fetchError;
      }

      setData((result as T[]) || []);
    } catch (err: any) {
      console.error(`Error fetching from ${tableName}:`, err);
      setError(err.message || 'An unexpected error occurred.');
      setData([]); // Clear data on error
    } finally {
      // This ensures the loading spinner ALWAYS stops.
      setLoading(false);
    }
  }, [tableName, selectQuery, filters]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
};