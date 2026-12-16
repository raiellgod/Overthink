begin;

create or replace function overthink_private.register_pin_failure(
    p_user_id uuid,
    p_scope text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
    v_attempts integer;
    v_delay integer;
    v_now timestamptz := clock_timestamp();
begin
    if p_scope is null or btrim(p_scope) = '' then
        raise exception 'INVALID_PIN_SCOPE';
    end if;

    perform overthink_private.lock_pin_account(
        p_user_id
    );

    insert into overthink_private.pin_rate_limits as limits (
        user_id,
        scope,
        failed_attempts,
        updated_at
    )
    values (
        p_user_id,
        p_scope,
        1,
        v_now
    )
    on conflict (user_id, scope)
    do update set
        failed_attempts = case
            when limits.updated_at
                <= v_now - interval '24 hours'
                and (
                    limits.blocked_until is null
                    or limits.blocked_until <= v_now
                )
            then 1
            else least(
                limits.failed_attempts + 1,
                1000
            )
        end,
        updated_at = v_now
    returning failed_attempts into v_attempts;

    v_delay := case
        when v_attempts >= 15 then 3600
        when v_attempts >= 10 then 900
        when v_attempts >= 5 then 300
        when v_attempts = 4 then 8
        when v_attempts = 3 then 4
        when v_attempts = 2 then 2
        else 1
    end;

    update overthink_private.pin_rate_limits
    set blocked_until =
        v_now + pg_catalog.make_interval(
            secs => v_delay
        )
    where user_id = p_user_id
      and scope = p_scope;
end;
$$;


-- Rejeitar identificadores nulos antes da validação.

create or replace function overthink_private.require_default_pin(
    p_user_id uuid,
    p_scope text,
    p_pin text
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    v_hash text;
begin
    perform overthink_private.lock_pin_account(
        p_user_id
    );

    if p_scope is null or btrim(p_scope) = '' then
        return jsonb_build_object(
            'ok', false,
            'code', 'INVALID_IDENTIFIER'
        );
    end if;

    select default_pin_hash
    into v_hash
    from overthink_private.privacy_settings
    where user_id = p_user_id;

    if v_hash is null then
        return jsonb_build_object(
            'ok', false,
            'code', 'PIN_NOT_CONFIGURED'
        );
    end if;

    return overthink_private.verify_pin(
        p_user_id,
        p_scope,
        p_pin,
        v_hash
    );
end;
$$;


revoke execute on function
overthink_private.register_pin_failure(uuid, text)
from public, anon, authenticated;

revoke execute on function
overthink_private.require_default_pin(uuid, text, text)
from public, anon, authenticated;

commit;