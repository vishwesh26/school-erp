import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 60_000; // 60 seconds
const PROFILE_TTL_MS = 60_000; // 60 seconds
const MAX_PROFILE_CACHE = 300;

const globalForCache = globalThis as unknown as {
  __erpLookupCache?: Map<string, CacheEntry<any>>;
  __erpProfileCache?: Map<string, CacheEntry<CachedUserProfile>>;
};

function getLookupStore(): Map<string, CacheEntry<any>> {
  if (!globalForCache.__erpLookupCache) {
    globalForCache.__erpLookupCache = new Map();
  }
  return globalForCache.__erpLookupCache;
}

function getProfileStore(): Map<string, CacheEntry<CachedUserProfile>> {
  if (!globalForCache.__erpProfileCache) {
    globalForCache.__erpProfileCache = new Map();
  }
  return globalForCache.__erpProfileCache;
}

async function withTtlCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS
): Promise<T> {
  const store = getLookupStore();
  const now = Date.now();
  const existing = store.get(key);
  if (existing && existing.expiresAt > now) {
    return existing.value as T;
  }

  const value = await fetcher();
  store.set(key, { value, expiresAt: now + ttlMs });
  return value;
}

export function invalidateLookupCache(keyPrefix?: string) {
  const store = getLookupStore();
  if (!keyPrefix) {
    store.clear();
    return;
  }
  store.forEach((_, k) => {
    if (k.startsWith(keyPrefix)) {
      store.delete(k);
    }
  });
}

export function invalidateUserProfileCache(userId?: string) {
  const store = getProfileStore();
  if (!userId) {
    store.clear();
    return;
  }
  store.forEach((_, k) => {
    if (k.startsWith(`${userId}:`)) {
      store.delete(k);
    }
  });
}

export const getCachedCurrentAcademicYear = cache(async (): Promise<{ name?: string } | null> => {
  return withTtlCache("academicYear:current", async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("AcademicYear")
      .select("name")
      .eq("isCurrent", true)
      .maybeSingle();
    return data || null;
  });
});

export const getCachedGrades = cache(async (): Promise<any[]> => {
  return withTtlCache("grades:all", async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("Grade")
      .select("id, level")
      .order("level", { ascending: true });
    return data || [];
  });
});

export const getCachedSubjects = cache(async (): Promise<any[]> => {
  return withTtlCache("subjects:all", async () => {
    const supabase = createClient();
    const { data } = await supabase.from("Subject").select("id, name");
    return data || [];
  });
});

export const getCachedClasses = cache(async (): Promise<any[]> => {
  return withTtlCache("classes:all", async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("Class")
      .select("id, name, capacity, gradeId, supervisorId")
      .order("name", { ascending: true });
    return data || [];
  }, 120_000);
});

export const getCachedClassesWithCount = cache(async (): Promise<any[]> => {
  return withTtlCache("classes:withCount", async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("Class")
      .select("id, name, capacity, gradeId, supervisorId, _count:Student(count)");
    return data || [];
  }, 120_000);
});

export const getCachedClassesForGrade = cache(
  async (gradeId: string | number): Promise<any[]> => {
    const gid = String(gradeId);
    return withTtlCache(
      `classes:grade:${gid}`,
      async () => {
        const supabase = createClient();
        const allClasses = await getCachedClasses();
        const gradeClasses = allClasses
          .filter((c: any) => String(c.gradeId) === gid)
          .sort((a: any, b: any) =>
            (a.name || "").localeCompare(b.name || "", undefined, { numeric: true })
          );

        if (gradeClasses.length === 0) return [];

        // Fast parallel head-only counts ONLY for this grade's divisions
        const counts = await Promise.all(
          gradeClasses.map(async (cls: any) => {
            const { count } = await supabase
              .from("Student")
              .select("id", { count: "exact", head: true })
              .eq("classId", cls.id);
            return count || 0;
          })
        );

        return gradeClasses.map((cls: any, idx: number) => ({
          ...cls,
          _count: [{ count: counts[idx] }],
        }));
      },
      60_000
    );
  }
);

export const getCachedClassName = cache(
  async (classId: string | number): Promise<string> => {
    const allClasses = await getCachedClasses();
    const match = allClasses.find((c: any) => String(c.id) === String(classId));
    return match?.name || "Class";
  }
);

export const getCachedAcademicYears = cache(async (): Promise<any[]> => {
  return withTtlCache(
    "academicYears:all",
    async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("AcademicYear")
        .select("id, name, startDate, isCurrent")
        .order("startDate", { ascending: false });
      return data || [];
    },
    300_000
  );
});

export const getCachedLessonCountForClass = cache(
  async (classId: string | number): Promise<number> => {
    return withTtlCache(
      `lessons:count:class:${classId}`,
      async () => {
        const supabase = createClient();
        const { count } = await supabase
          .from("Lesson")
          .select("id", { count: "exact", head: true })
          .eq("classId", classId);
        return count || 0;
      },
      120_000
    );
  }
);

export const getCachedTeachers = cache(async (): Promise<any[]> => {
  return withTtlCache("teachers:basic", async () => {
    const supabase = createClient();
    const { data } = await supabase.from("Teacher").select("id, name, surname");
    return data || [];
  });
});

export const getCachedExamTitles = cache(async (): Promise<any[]> => {
  return withTtlCache("exams:titles", async () => {
    const supabase = createClient();
    const { data } = await supabase.from("Exam").select("id, title");
    return data || [];
  });
});

export const getCachedAssignmentTitles = cache(async (): Promise<any[]> => {
  return withTtlCache("assignments:titles", async () => {
    const supabase = createClient();
    const { data } = await supabase.from("Assignment").select("id, title");
    return data || [];
  });
});

export const getCachedStudentNames = cache(async (): Promise<any[]> => {
  return withTtlCache("students:basic", async () => {
    const supabase = createClient();
    const { data } = await supabase.from("Student").select("id, name, surname");
    return data || [];
  });
});

export const getCachedLessonNames = cache(async (): Promise<any[]> => {
  return withTtlCache("lessons:basic", async () => {
    const supabase = createClient();
    const { data } = await supabase.from("Lesson").select("id, name, teacherId");
    return data || [];
  });
});

export interface CachedUserProfile {
  name: string;
  img: string | null;
  identifier: string | null;
  role: string;
}

export const getCachedUserProfile = cache(
  async (userId: string, role: string): Promise<CachedUserProfile> => {
    if (role === "admin") {
      return {
        name: "Administrator",
        img: null,
        identifier: "Admin Console",
        role,
      };
    }

    const cacheKey = `${userId}:${role}`;
    const store = getProfileStore();
    const now = Date.now();
    const cached = store.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }

    const supabase = createClient();
    const profile: CachedUserProfile = {
      name: "User",
      img: null,
      identifier: null,
      role,
    };

    try {
      if (role === "student") {
        const { data } = await supabase
          .from("Student")
          .select("name, surname, img, rollNumber")
          .eq("id", userId)
          .maybeSingle();
        if (data) {
          profile.name = `${data.name} ${data.surname || ""}`.trim();
          profile.img = data.img;
          profile.identifier = data.rollNumber ? `Roll: ${data.rollNumber}` : null;
        }
      } else if (role === "teacher") {
        const { data } = await supabase
          .from("Teacher")
          .select("name, surname, img, username")
          .eq("id", userId)
          .maybeSingle();
        if (data) {
          profile.name = `${data.name} ${data.surname || ""}`.trim();
          profile.img = data.img;
          profile.identifier = data.username ? `ID: ${data.username}` : null;
        }
      } else if (role === "parent") {
        const { data } = await supabase
          .from("Parent")
          .select("name, surname")
          .eq("id", userId)
          .maybeSingle();
        if (data) {
          profile.name = `${data.name} ${data.surname || ""}`.trim();
          profile.identifier = "Parent Account";
        }
      } else {
        const tableName = role.charAt(0).toUpperCase() + role.slice(1);
        const { data } = await supabase
          .from(tableName)
          .select("name, surname, img")
          .eq("id", userId)
          .maybeSingle();
        if (data) {
          profile.name = `${data.name} ${data.surname || ""}`.trim();
          profile.img = data.img;
        }
      }
    } catch {
      // Ignore profile fetch errors and fall back to defaults
    }

    // Evict oldest entries if cache grows too large
    if (store.size >= MAX_PROFILE_CACHE) {
      const firstKey = store.keys().next().value;
      if (firstKey) store.delete(firstKey);
    }
    store.set(cacheKey, { value: profile, expiresAt: now + PROFILE_TTL_MS });

    return profile;
  }
);
