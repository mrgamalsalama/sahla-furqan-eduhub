import type { SavedLesson, LessonSettings } from '@/types';

const LESSONS_KEY = 'eduhub_lessons';
const SETTINGS_KEY = 'eduhub_settings';

export function getSavedLessons(): SavedLesson[] {
  try {
    const raw = localStorage.getItem(LESSONS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.map((item: any) => {
      const htmlContent = item.contentHtml || item.html || '';
      return {
        ...item,
        contentHtml: htmlContent,
        html: htmlContent,
      };
    });
  } catch {
    return [];
  }
}

export function saveLesson(lesson: SavedLesson): void {
  const htmlContent = lesson.contentHtml || lesson.html || '';
  const normalizedLesson: SavedLesson = {
    ...lesson,
    contentHtml: htmlContent,
    html: htmlContent,
  };
  const lessons = getSavedLessons();
  const idx = lessons.findIndex((l) => l.id === normalizedLesson.id);
  if (idx >= 0) {
    lessons[idx] = normalizedLesson;
  } else {
    lessons.unshift(normalizedLesson);
  }

  // 1. Try standard save
  try {
    localStorage.setItem(LESSONS_KEY, JSON.stringify(lessons));
    return;
  } catch (err) {
    console.warn('Quota exceeded while saving lesson to eduhub_lessons. Initiating automatic storage optimization...', err);
  }

  // 2. Step A: Aggressive cleanup of bloated teacher resources if they are consuming the storage
  try {
    const rawRes = localStorage.getItem(RESOURCES_KEY);
    if (rawRes) {
      const parsedRes = JSON.parse(rawRes);
      if (Array.isArray(parsedRes)) {
        // Strip heavy base64 and dataUrls from all teacher resources
        const trimmedRes = parsedRes.map((r: any) => ({
          ...r,
          dataUrl: undefined,
          base64: undefined,
          textContent: r.textContent ? r.textContent.slice(0, 10000) : undefined,
        }));
        localStorage.setItem(RESOURCES_KEY, JSON.stringify(trimmedRes));
      }
    }
  } catch (cleanErr) {
    console.warn('Unable to trim resources:', cleanErr);
  }

  // 3. Step B: Retry saving the lessons
  try {
    localStorage.setItem(LESSONS_KEY, JSON.stringify(lessons));
    return;
  } catch {
    console.warn('Still exceeded after trimming resources. Trimming lessons list...');
  }

  // 4. Step C: Keep latest 25 lessons and retry
  const trimmedLessons = lessons.slice(0, 25);
  try {
    localStorage.setItem(LESSONS_KEY, JSON.stringify(trimmedLessons));
    return;
  } catch {
    // 5. Step D: Keep latest 10 lessons only
    const compactLessons = lessons.slice(0, 10);
    try {
      localStorage.setItem(LESSONS_KEY, JSON.stringify(compactLessons));
    } catch (finalErr) {
      console.error('Critical: Failed to save lesson even after pruning storage:', finalErr);
    }
  }
}

export function deleteLesson(id: string): void {
  const lessons = getSavedLessons().filter((l) => l.id !== id);
  try {
    localStorage.setItem(LESSONS_KEY, JSON.stringify(lessons));
  } catch (err) {
    console.warn('Error deleting lesson from localStorage:', err);
  }
}

export function getLessonSettings(): LessonSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw) as LessonSettings;
    // Only restore reusable teacher profile defaults; never leak old task-specific topics, prompts, or passages across studios
    return {
      ...defaultSettings(),
      subject: parsed.subject || '',
      grade: parsed.grade || '',
      duration: parsed.duration || '45 دقيقة',
      studentLevel: parsed.studentLevel || 'متوسط',
      teacherName: parsed.teacherName || '',
      contentLanguage: parsed.contentLanguage || 'ar',
      institution: parsed.institution || 'sahlah',
      lmsTarget: parsed.lmsTarget || 'sahlah_cypher',
      lessonTitle: '',
      teacherPrompt: '',
      sourceText: '',
      customStandards: '',
      selectedSubCriteria: [],
    };
  } catch {
    return defaultSettings();
  }
}

export function saveLessonSettings(settings: LessonSettings): void {
  try {
    // Persist only reusable teacher defaults — never save per-task topic/prompt/sourceText that could hijack future requests
    const reusableDefaults: Partial<LessonSettings> = {
      subject: settings.subject,
      grade: settings.grade,
      duration: settings.duration,
      studentLevel: settings.studentLevel,
      teacherName: settings.teacherName,
      contentLanguage: settings.contentLanguage,
      institution: settings.institution,
      lmsTarget: settings.lmsTarget,
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(reusableDefaults));
  } catch (err) {
    console.warn('Error saving settings to localStorage:', err);
  }
}

function defaultSettings(): LessonSettings {
  return {
    subject: '',
    grade: '',
    duration: '45 دقيقة',
    studentLevel: 'متوسط',
    teacherName: '',
    lessonTitle: '',
    contentLanguage: 'ar',
    institution: 'sahlah',
    teacherPrompt: '',
    sourceText: '',
    customStandards: '',
    selectedSubCriteria: [],
  };
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// -------------------------------------------------------------
// Teacher Resources Locker (حقيبتي ومصادري السحابية)
// -------------------------------------------------------------
const RESOURCES_KEY = 'eduhub_teacher_resources';

export function getTeacherResources(): import('@/types').TeacherResource[] {
  try {
    const raw = localStorage.getItem(RESOURCES_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveTeacherResource(res: import('@/types').TeacherResource): void {
  const resources = getTeacherResources();
  const idx = resources.findIndex((r) => r.id === res.id);
  if (idx >= 0) {
    resources[idx] = { ...res, updatedAt: Date.now() };
  } else {
    resources.unshift({ ...res, createdAt: res.createdAt || Date.now(), updatedAt: Date.now() });
  }

  // Attempt to save with graceful fallback if localStorage quota exceeded
  try {
    localStorage.setItem(RESOURCES_KEY, JSON.stringify(resources));
  } catch (err: any) {
    console.warn('localStorage quota exceeded while saving teacher resources. Trimming heavy payloads...', err);

    // Step 1: Strip bulky dataUrl/base64 from older resources to keep metadata and texts intact
    const trimmed = resources.map((r, i) => {
      if (i > 0 && (r.dataUrl || r.base64)) {
        return { ...r, dataUrl: undefined, base64: undefined };
      }
      return r;
    });

    try {
      localStorage.setItem(RESOURCES_KEY, JSON.stringify(trimmed));
    } catch {
      // Step 2: If still overflowing, strip from all resources except metadata + keep latest 15
      const lean = resources.slice(0, 15).map((r) => ({
        ...r,
        dataUrl: undefined,
        base64: undefined,
        textContent: r.textContent ? r.textContent.slice(0, 5000) : undefined,
      }));
      try {
        localStorage.setItem(RESOURCES_KEY, JSON.stringify(lean));
      } catch (finalErr) {
        console.error('Critical: unable to persist to localStorage:', finalErr);
      }
    }
  }
}

export function deleteTeacherResource(id: string): void {
  const resources = getTeacherResources().filter((r) => r.id !== id);
  try {
    localStorage.setItem(RESOURCES_KEY, JSON.stringify(resources));
  } catch (err) {
    console.warn('deleteTeacherResource storage error:', err);
  }
}

export function toggleTeacherResourcePublic(id: string, isPublic: boolean): void {
  const resources = getTeacherResources();
  const target = resources.find((r) => r.id === id);
  if (target) {
    target.isPublic = isPublic;
    target.updatedAt = Date.now();
    try {
      localStorage.setItem(RESOURCES_KEY, JSON.stringify(resources));
    } catch (err) {
      console.warn('toggleTeacherResourcePublic storage error:', err);
    }
  }
}

export function autoSaveUploadedResource(
  file: import('@/types').UploadedFile,
  meta?: { subject?: string; grade?: string; user?: any; pageCount?: number }
): import('@/types').TeacherResource {
  const existingList = getTeacherResources();
  // Check if identical file already exists by name & size
  const found = existingList.find((r) => r.name === file.name && Math.abs(r.size - (file.size || 0)) < 100);
  if (found) {
    return found;
  }

  let resType: import('@/types').TeacherResource['type'] = 'other';
  if (file.type === 'pdf' || file.mimeType === 'application/pdf') resType = 'pdf';
  else if (file.type === 'word') resType = 'word';
  else if (file.type === 'powerpoint') resType = 'powerpoint';
  else if (file.type === 'image') resType = 'image';
  else if (file.type === 'text') resType = 'text';

  // If file is larger than 1.5MB, do not embed raw base64/dataUrl into localStorage to prevent quota exhaustion
  const isLarge = (file.size || 0) > 1.5 * 1024 * 1024 || (file.base64 && file.base64.length > 2 * 1024 * 1024);

  const newRes: import('@/types').TeacherResource = {
    id: file.id || uid(),
    name: file.name,
    title: file.name.replace(/\.[^/.]+$/, ''),
    type: resType,
    size: file.size || (file.base64 ? Math.round(file.base64.length * 0.75) : 1024),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    subject: meta?.subject,
    grade: meta?.grade,
    dataUrl: isLarge ? undefined : file.dataUrl,
    base64: isLarge ? undefined : file.base64,
    mimeType: file.mimeType,
    textContent: file.textContent ? file.textContent.slice(0, 100000) : undefined,
    pageCount: meta?.pageCount,
    isPublic: false,
    source: 'upload',
    userId: meta?.user?.id,
    userName: meta?.user?.user_metadata?.full_name || meta?.user?.email?.split('@')[0],
    userEmail: meta?.user?.email,
  };

  saveTeacherResource(newRes);
  return newRes;
}

