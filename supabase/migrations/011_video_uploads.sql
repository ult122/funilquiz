-- Permit compact video uploads while limiting all assets to 20 MB per file.
update storage.buckets
set file_size_limit = 20971520,
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/webm'
    ]
where id = 'quiz-assets';
