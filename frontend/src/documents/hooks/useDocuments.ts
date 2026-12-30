import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AcademicDocument, ReportDocumentPayload } from '../../../types/document';
import {
  documentsApi,
  DocumentFilters,
  UploadDocumentPayload,
} from '../api/documents.api';

export function useDocuments(filters: DocumentFilters) {
  return useQuery({
    queryKey: ['documents', filters],
    queryFn: () => documentsApi.getDocuments(filters),
  });
}

export function useFavoriteDocuments() {
  return useQuery({
    queryKey: ['documents', 'favorites'],
    queryFn: () => documentsApi.getFavoriteDocuments(),
  });
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ documentId, nextFavorite }: { documentId: string; nextFavorite: boolean }) =>
      documentsApi.toggleFavorite(documentId, nextFavorite),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });
}

export function useRateDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ doc, rating }: { doc: AcademicDocument; rating: number }) =>
      documentsApi.rateDocument(doc, rating),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });
}

export function useReportDocument() {
  return useMutation({
    mutationFn: ({ doc, payload }: { doc: AcademicDocument; payload: ReportDocumentPayload }) =>
      documentsApi.reportDocument(doc, payload),
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const mutation = useMutation({
    mutationFn: (payload: UploadDocumentPayload) => {
      setUploadProgress(0);
      return documentsApi.uploadDocument(payload, (percent) => {
        setUploadProgress(percent);
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });

  const resetProgress = () => setUploadProgress(0);

  return {
    ...mutation,
    uploadProgress,
    resetProgress,
  };
}

export function useDownloadDocument() {
  const queryClient = useQueryClient();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (doc: AcademicDocument) => {
      setDownloadingId(doc.id);
      try {
        return await documentsApi.downloadDocument(doc);
      } finally {
        setDownloadingId(null);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });

  return {
    ...mutation,
    downloadingId,
  };
}