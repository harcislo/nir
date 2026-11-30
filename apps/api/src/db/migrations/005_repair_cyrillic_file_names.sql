-- Older uploads could interpret the UTF-8 bytes of a filename as Latin-1.
-- Limit the repair to valid UTF-8 candidates that contain Cyrillic byte pairs.
DO $$
DECLARE
  old_file record;
  decoded_name text;
BEGIN
  FOR old_file IN
    SELECT id, original_name
    FROM files
    WHERE original_name ~ U&'[\00D0-\00D3][\0080-\00BF]'
      AND original_name !~ U&'[^\0001-\00FF]'
  LOOP
    BEGIN
      decoded_name := convert_from(convert_to(old_file.original_name, 'LATIN1'), 'UTF8');
    EXCEPTION
      WHEN character_not_in_repertoire OR untranslatable_character THEN
        CONTINUE;
    END;

    IF decoded_name ~ U&'[\0400-\04FF]' THEN
      UPDATE files
      SET original_name = decoded_name
      WHERE id = old_file.id AND original_name = old_file.original_name;
    END IF;
  END LOOP;
END;
$$;
