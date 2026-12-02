/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Engineer: Milestone 3 (Pertemuan 11)
 *
 * Hook Pencarian Reaktif Berbasis RxJS
 * Menghubungkan input UI FilterBar ke Zustand Store (`setSearchQuery`)
 * lewat RxJS Subject (debounceTime 300ms, distinctUntilChanged, switchMap)
 * serta memastikan cleanup subscription saat unmount.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createSearchPipeline,
  SearchPipelineHandle,
} from '../services/searchPipeline';
import { useReportStore } from '../store/useReportStore';

export interface UseReportSearchReturn {
  searchInput: string;
  onSearchChange: (text: string) => void;
  clearSearch: () => void;
}

export function useReportSearch(): UseReportSearchReturn {
  const storeSearchQuery = useReportStore(
    (state) => state.filter.searchQuery ?? ''
  );
  const setSearchQuery = useReportStore((state) => state.setSearchQuery);

  const [searchInput, setSearchInput] = useState<string>(storeSearchQuery);
  const pipelineRef = useRef<SearchPipelineHandle | null>(null);
  const prevStoreQueryRef = useRef<string>(storeSearchQuery);

  useEffect(() => {
    const pipeline = createSearchPipeline((resolvedQuery) => {
      setSearchQuery(resolvedQuery);
    });
    pipelineRef.current = pipeline;

    return () => {
      pipeline.dispose();
      pipelineRef.current = null;
    };
  }, [setSearchQuery]);

  // Sinkronisasi apabila filter di-reset dari luar (misalnya tombol Reset di FilterBar)
  useEffect(() => {
    if (storeSearchQuery === '' && prevStoreQueryRef.current !== '') {
      setSearchInput('');
      pipelineRef.current?.reset();
    }
    prevStoreQueryRef.current = storeSearchQuery;
  }, [storeSearchQuery]);

  const onSearchChange = useCallback((text: string) => {
    setSearchInput(text);
    pipelineRef.current?.push(text);
  }, []);

  const clearSearch = useCallback(() => {
    setSearchInput('');
    pipelineRef.current?.reset();
  }, []);

  return {
    searchInput,
    onSearchChange,
    clearSearch,
  };
}
