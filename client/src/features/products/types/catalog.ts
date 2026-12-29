export type CatalogParams = {
  page: number;
  pageSize: number;
  status: string;
  sort: 'oldest' | 'newest';
  q: string | undefined;
  creator: string | undefined;
  from: string | undefined;
  to: string | undefined;
};

export type ChangeCatalog = (changes: Partial<CatalogParams>) => void;
