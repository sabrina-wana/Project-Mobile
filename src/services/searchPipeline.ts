/**
 * Civic Pulse & Community Disaster Management (SDG 11)
 * Lead Engineer: Milestone 3 (Pertemuan 11)
 *
 * RxJS Reactive Search Pipeline
 * Menggunakan Subject dengan debounceTime(300), distinctUntilChanged(), dan switchMap()
 * agar kueri pencarian tidak memicu pembaruan store berlebihan saat pengguna mengetik.
 */

import {
  debounceTime,
  distinctUntilChanged,
  from,
  map,
  Observable,
  Subject,
  Subscription,
  switchMap,
} from 'rxjs';

export interface SearchPipelineHandle {
  push: (rawQuery: string) => void;
  reset: () => void;
  dispose: () => void;
}

export type SearchExecutor = (normalizedQuery: string) => Observable<string> | Promise<string>;

const defaultSearchExecutor: SearchExecutor = (normalizedQuery: string): Promise<string> => {
  return Promise.resolve(normalizedQuery);
};

/**
 * Membuat instance pipeline pencarian reaktif berbasis RxJS.
 * Caller wajib memanggil `dispose()` saat komponen/hook unmount.
 */
export function createSearchPipeline(
  onQueryResolved: (query: string) => void,
  executor: SearchExecutor = defaultSearchExecutor
): SearchPipelineHandle {
  const inputSubject = new Subject<string>();

  const subscription: Subscription = inputSubject
    .pipe(
      map((raw) => raw.trim()),
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((normalizedQuery) => from(executor(normalizedQuery)))
    )
    .subscribe({
      next: (resolvedQuery) => {
        onQueryResolved(resolvedQuery);
      },
    });

  return {
    push: (rawQuery: string) => {
      if (!inputSubject.closed) {
        inputSubject.next(rawQuery);
      }
    },
    reset: () => {
      if (!inputSubject.closed) {
        inputSubject.next('');
      }
    },
    dispose: () => {
      subscription.unsubscribe();
      if (!inputSubject.closed) {
        inputSubject.complete();
      }
    },
  };
}
