ALTER TABLE public.document_repository ADD COLUMN guiding_doc_url text NULL;
-- Optionally, a file name:
ALTER TABLE public.document_repository ADD COLUMN guiding_doc_filename text NULL;
