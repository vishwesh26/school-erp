import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://pazdautizflpnwgcmrty.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhemRhdXRpemZscG53Z2NtcnR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU4MTAxMDEsImV4cCI6MjA4MTM4NjEwMX0.1EbvsBWpDhI1AUWlAjfGzJLvpqrlzqgqIvDCdBWD1pQ';

export const createClient = cache(() => {
    const cookieStore = cookies()

    return createServerClient(
        supabaseUrl,
        supabaseAnonKey,
        {
            cookies: {
                getAll() {
                    return cookieStore.getAll()
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        )
                    } catch {
                        // The `setAll` method was called from a Server Component.
                        // This can be ignored if you have middleware refreshing
                        // user sessions.
                    }
                },
            },
        }
    )
})

export interface VerifiedAuthUser {
    id: string;
    email?: string;
    phone?: string;
    user_metadata: {
        role?: string;
        [key: string]: any;
    };
}

/**
 * Returns the authenticated user for the current request, deduplicated via React cache().
 * When middleware has already verified the user via supabase.auth.getUser(), reads the
 * stripped-and-rewritten internal request headers to eliminate redundant network round-trips.
 */
export const getAuthUser = cache(async (): Promise<VerifiedAuthUser | null> => {
    try {
        const hdrs = headers();
        if (hdrs.get("x-auth-verified") === "1") {
            const id = hdrs.get("x-auth-user-id");
            if (id) {
                return {
                    id,
                    email: hdrs.get("x-auth-user-email") || undefined,
                    phone: hdrs.get("x-auth-user-phone") || undefined,
                    user_metadata: {
                        role: hdrs.get("x-auth-user-role") || undefined,
                    },
                };
            }
            return null;
        }
    } catch {
        // Fallback if headers() is unavailable
    }

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    return {
        id: user.id,
        email: user.email,
        phone: user.phone,
        user_metadata: user.user_metadata || {},
    };
})
