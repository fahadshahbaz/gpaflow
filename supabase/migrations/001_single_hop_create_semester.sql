-- Single-round-trip semester creation with atomic per-user sequential numbering.
-- Run this migration against your Supabase Postgres database.

CREATE OR REPLACE FUNCTION public.create_semester_next(
	p_name text,
	p_year integer DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::integer
)
RETURNS public.semesters
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
	v_user_id uuid := auth.uid();
	v_next_number integer;
	v_created public.semesters;
BEGIN
	IF v_user_id IS NULL THEN
		RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
	END IF;

	IF btrim(COALESCE(p_name, '')) = '' THEN
		RAISE EXCEPTION 'Semester name is required' USING ERRCODE = '22023';
	END IF;

	PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text));

	SELECT COALESCE(MAX(semester_number), 0) + 1
	INTO v_next_number
	FROM public.semesters
	WHERE user_id = v_user_id;

	INSERT INTO public.semesters (user_id, name, semester_number, year)
	VALUES (v_user_id, btrim(p_name), v_next_number, p_year)
	RETURNING * INTO v_created;

	RETURN v_created;
END;
$$;

REVOKE ALL ON FUNCTION public.create_semester_next(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_semester_next(text, integer) TO authenticated;
