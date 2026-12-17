-- Add audio MIME types without removing image/video types configured on the bucket.
update storage.buckets as bucket
set file_size_limit = 20971520,
    allowed_mime_types = array(
      select distinct mime_type
      from unnest(
        coalesce(bucket.allowed_mime_types, array[]::text[]) || array[
          'audio/mpeg',
          'audio/mp4',
          'audio/x-m4a',
          'audio/wav',
          'audio/x-wav',
          'audio/wave',
          'audio/ogg',
          'audio/webm',
          'audio/aac',
          'audio/flac',
          'audio/x-flac'
        ]::text[]
      ) as allowed(mime_type)
      order by mime_type
    )
where bucket.id = 'quiz-assets';
