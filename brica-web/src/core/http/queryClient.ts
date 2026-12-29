import { QueryClient } from '@tanstack/react-query';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: 30_000,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const queryClient = createQueryClient();

export const queryKeys = {
  auth: {
    session: ['auth', 'session'] as const,
  },
  health: ['health'] as const,
  clients: {
    all: ['clients'] as const,
    lists: () => ['clients', 'list'] as const,
    list: (params: { page?: number; size?: number; q?: string }) => ['clients', 'list', params] as const,
    details: () => ['clients', 'detail'] as const,
    detail: (id: number) => ['clients', 'detail', id] as const,
  },
  works: {
    all: ['works'] as const,
    lists: () => ['works', 'list'] as const,
    list: (params: { page?: number; size?: number; q?: string; clientId?: number; includeDeleted?: boolean }) =>
      ['works', 'list', params] as const,
    details: () => ['works', 'detail'] as const,
    detail: (id: number) => ['works', 'detail', id] as const,
    information: (id: number) => ['works', 'information', id] as const,
    attachments: (workId: number) => ['works', 'attachments', workId] as const,
  },
  packages: {
    all: ['packages'] as const,
    lists: () => ['packages', 'list'] as const,
    list: (params: { page?: number; size?: number; clientId?: number; workId?: number; q?: string }) =>
      ['packages', 'list', params] as const,
    detail: (id: number) => ['packages', 'detail', id] as const,
    templates: () => ['templates'] as const,
    template: (id: number) => ['templates', id] as const,
    versions: (templateId: number) => ['templates', templateId, 'versions'] as const,
  },
  referenceFields: {
    all: ['referenceFields'] as const,
    lists: () => ['referenceFields', 'list'] as const,
    list: (params: { page?: number; size?: number; q?: string }) => ['referenceFields', 'list', params] as const,
    detail: (id: number) => ['referenceFields', 'detail', id] as const,
    attributes: ['referenceFields', 'attributes'] as const,
  },
  generations: {
    all: ['generations'] as const,
    options: (workId: number) => ['generations', 'options', workId] as const,
    workList: (workId: number) => ['generations', 'work', workId] as const,
    detail: (workId: number, generationId: number) => ['generations', 'detail', workId, generationId] as const,
    review: (workId: number, generationId: number) => ['generations', 'review', workId, generationId] as const,
    history: (params: { page?: number; size?: number; includeDeleted?: boolean }) =>
      ['generations', 'history', params] as const,
  },
} as const;
