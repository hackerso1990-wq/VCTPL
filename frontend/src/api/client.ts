import {
  User,
  Course,
  Enrollment,
  LabAssignment,
  LabSession,
  LoginCredentials,
  LibraryItem,
  SecurityDomain,
  LibraryContentType,
  ContentProposal,
  ProposalStatus,
  Exam,
  Exercise,
  CourseUnit,
  StudentProgressSummary,
} from '../types';
import {
  INITIAL_LIBRARY_ITEMS,
  SAMPLE_COURSE_UNITS,
  SAMPLE_EXAMS,
  SAMPLE_EXERCISES,
  INITIAL_PROPOSALS,
  AVAILABLE_COURSES,
} from './libraryData';

let inMemoryCsrfToken = '';

export function getCsrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  if (match && match[1]) {
    return decodeURIComponent(match[1]);
  }
  return inMemoryCsrfToken;
}

export function setInMemoryCsrfToken(token: string) {
  if (token && typeof token === 'string') {
    inMemoryCsrfToken = token;
  }
}

interface ApiResponse<T = any> {
  ok: boolean;
  error?: string;
  message?: string;
  [key: string]: any;
}

async function request<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});

  // Send CSRF token for unsafe methods
  const method = (options.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
    let csrfToken = getCsrfToken();
    // إذا لم يتوفر الكوكي محلياً، نطلبه صراحة من خادم المصادقة لتثبيته
    if (!csrfToken && endpoint !== '/api/auth/csrf/') {
      try {
        const csrfRes = await fetch('/api/auth/csrf/', { credentials: 'include' });
        if (csrfRes.ok) {
          const csrfData = await csrfRes.json();
          csrfToken = csrfData.csrfToken || getCsrfToken();
          if (csrfToken) setInMemoryCsrfToken(csrfToken);
        }
      } catch {
        csrfToken = getCsrfToken();
      }
    }

    if (csrfToken && !headers.has('X-CSRFToken')) {
      headers.set('X-CSRFToken', csrfToken);
    }
  }

  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  headers.set('Accept', 'application/json');

  const config: RequestInit = {
    ...options,
    headers,
    credentials: 'include', // Send session cookies
  };

  const response = await fetch(endpoint, config);

  let data: any = {};
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
    if (data && data.csrfToken) {
      setInMemoryCsrfToken(data.csrfToken);
    }
  }

  if (!response.ok) {
    const errorMsg = data.error || data.message || `HTTP ${response.status}: فشل الطلب`;
    const error: any = new Error(errorMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

// ----------------- Auth API -----------------
export const authApi = {
  async me(): Promise<{ ok: boolean; user: User }> {
    return request('/api/auth/me/');
  },

  async login(
    credentialsOrUsername: LoginCredentials | string,
    optionalPassword?: string
  ): Promise<{ ok: boolean; user: User; message: string }> {
    let username = '';
    let password = '';
    if (typeof credentialsOrUsername === 'object') {
      username = credentialsOrUsername.username;
      password = credentialsOrUsername.password;
    } else {
      username = credentialsOrUsername;
      password = optionalPassword || '';
    }

    return request('/api/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  async logout(): Promise<{ ok: boolean; message: string }> {
    return request('/api/auth/logout/', {
      method: 'POST',
    });
  },

  async getCsrf(): Promise<string> {
    const data = await request<{ ok: boolean; csrfToken: string }>('/api/auth/csrf/');
    return data.csrfToken;
  },
};

// ----------------- Courses API -----------------
export const coursesApi = {
  async getPublicCourses(): Promise<Course[]> {
    const data = await request<{ ok: boolean; courses: Course[] }>('/api/courses/public/');
    return data.courses || [];
  },

  async getAllCourses(): Promise<Course[]> {
    return AVAILABLE_COURSES;
  },

  async getCourseById(courseIdOrCode: string): Promise<Course | null> {
    const cleanId = courseIdOrCode.trim().toLowerCase();
    const found = AVAILABLE_COURSES.find(
      (c) =>
        c.id.toLowerCase() === cleanId ||
        c.code.toLowerCase() === cleanId ||
        c.id.toLowerCase() === `course-${cleanId}`
    );
    return found || null;
  },

  async getAcademicCourseDetail(courseIdOrCode: string): Promise<any> {
    const clean = courseIdOrCode.trim();
    const data = await request<{ ok: boolean; course: any }>(
      `/api/courses/courses/${encodeURIComponent(clean)}/`
    );
    if (data && data.ok && data.course) {
      return data.course;
    }
    throw new Error('تعذر تحميل بيانات المقرر الأكاديمي.');
  },

  async getMyCourses(): Promise<Course[]> {
    const data = await request<{ ok: boolean; courses: any[] }>('/api/courses/courses/');
    if (data.ok && Array.isArray(data.courses)) {
      return data.courses.map((c) => {
        const catalogMatch = AVAILABLE_COURSES.find(
          (ac) => ac.code.toUpperCase() === c.code.toUpperCase()
        );
        return {
          id: c.university_course_id || c.id,
          code: c.code,
          title: c.title,
          description: c.description || catalogMatch?.description || '',
          credit_hours: catalogMatch?.credit_hours || 3,
          department: catalogMatch?.department || 'قسم الأمن السيبراني • كلية الهندسة وعلوم الحاسوب',
          academic_year: c.academic_year || '',
          term: c.term || '',
          section_code: c.section_code || '',
          enrollment_type: 'university_assigned' as const,
          domain: catalogMatch?.domain || 'web',
          difficulty: catalogMatch?.difficulty || 'beginner',
          duration_weeks: catalogMatch?.duration_weeks || 14,
          labs_count: catalogMatch?.labs_count || 0,
          banner_gradient: catalogMatch?.banner_gradient || 'from-amber-600/30 via-navy-900 to-navy-950',
          university: {
            id: c.university_id || '1',
            code: c.university_code || '',
            name: c.university_name || '',
          },
        };
      });
    }
    return [];
  },

  async getMySelfPacedCourses(): Promise<Course[]> {
    // الخلفية لا توفر نموذج تسجيل مستقل للتعلم الذاتي؛ المسارات متاحة للدراسة الحرة المفتوحة.
    return [];
  },

  async getSelfPacedCatalog(): Promise<Course[]> {
    return AVAILABLE_COURSES.filter((c) => c.enrollment_type === 'self_paced');
  },

  async getCourseUnits(courseCode: string): Promise<CourseUnit[]> {
    const cleanCode = courseCode.trim().toUpperCase();
    return SAMPLE_COURSE_UNITS[cleanCode] || [];
  },

  async getCourseLabs(courseIdOrCode: string): Promise<{
    ok: boolean;
    course: any;
    total_labs: number;
    labs: Array<{
      course_lab_id: string;
      lab_id: string;
      name: string;
      title: string;
      description: string;
      category: string;
      difficulty: string;
      docker_image: string;
      max_duration_min: number;
      memory_limit_mb: number;
      cpu_limit: number;
      order_index: number;
      is_mandatory: boolean;
      status: string;
    }>;
  }> {
    return request(`/api/courses/courses/${encodeURIComponent(courseIdOrCode)}/labs/`);
  },

  async enrollSelfPaced(courseCode: string): Promise<{ ok: boolean; message: string }> {
    return {
      ok: true,
      message: `تم التسجيل بنجاح في مسار التعلم الذاتي (${courseCode}). يمكنك بدء الدروس والمعامل مباشرة.`,
    };
  },

  async unenrollSelfPaced(courseCode: string): Promise<{ ok: boolean; message: string }> {
    return { ok: true, message: 'تم إلغاء التسجيل في المسار الذاتي بنجاح.' };
  },

  async getInstructorCourses(): Promise<{ ok: boolean; courses: any[] }> {
    return request('/api/courses/instructor/courses/');
  },

  async getInstructorCourseDetail(courseIdentifier: string): Promise<{
    ok: boolean;
    course: any;
    students_count: number;
    labs_count: number;
    proposals_count?: number;
    activities_count?: number;
    labs: any[];
    students: any[];
    proposals?: any[];
    activities?: any[];
    progress_summary?: {
      total_sessions_count: number;
      active_sessions_count: number;
      students_with_progress_count: number;
      avg_completion_percentage: number | null;
      completed_labs_total: number;
    };
    recent_sessions?: any[];
  }> {
    return request(`/api/courses/instructor/courses/${encodeURIComponent(courseIdentifier)}/`);
  },

  async getCentralLabLibrary(
    courseIdentifier: string,
    params?: { search?: string; category?: string; difficulty?: string }
  ): Promise<{ ok: boolean; labs: any[]; total: number }> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.category && params.category !== 'all') q.set('category', params.category);
    if (params?.difficulty && params.difficulty !== 'all') q.set('difficulty', params.difficulty);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return request(`/api/courses/instructor/courses/${encodeURIComponent(courseIdentifier)}/labs/library/${qs}`);
  },

  async addLabToCourse(
    courseIdentifier: string,
    data: { lab_id: string; is_mandatory?: boolean; order_index?: number }
  ): Promise<{ ok: boolean; message: string; course_lab_id?: string; lab_id?: string; error?: string }> {
    return request(`/api/courses/instructor/courses/${encodeURIComponent(courseIdentifier)}/labs/add/`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateCourseLabStatus(
    courseIdentifier: string,
    data: { lab_id: string; status: 'published' | 'closed' | 'active' | 'suspended' }
  ): Promise<{ ok: boolean; message: string; lab_id: string; course_status: string; is_available_to_students: boolean; error?: string }> {
    return request(`/api/courses/instructor/courses/${encodeURIComponent(courseIdentifier)}/labs/status/`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async bulkCourseLabAction(
    courseIdentifier: string,
    data: { lab_ids: string[]; action: 'activate' | 'suspend' | 'request_removal'; reason?: string }
  ): Promise<{ ok: boolean; message: string; action: string; affected_count: number; request_id?: string; error?: string }> {
    return request(`/api/courses/instructor/courses/${encodeURIComponent(courseIdentifier)}/labs/bulk-action/`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

// ----------------- Institutional Lab Proposals API (Table 4-5) -----------------
export const labProposalsApi = {
  async getProposals(): Promise<{ ok: boolean; proposals: any[] }> {
    return request('/api/courses/proposals/');
  },
  async submitProposal(payload: any): Promise<any> {
    return request('/api/courses/proposals/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async approveProposal(id: string): Promise<any> {
    return request(`/api/courses/proposals/${id}/approve/`, { method: 'POST' });
  },
  async rejectProposal(id: string, reason: string): Promise<any> {
    return request(`/api/courses/proposals/${id}/reject/`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
  async requestProposalInfo(id: string, notes: string): Promise<any> {
    return request(`/api/courses/proposals/${id}/needs-info/`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  },
};

// ----------------- Enrollments API -----------------
export const enrollmentsApi = {
  async getMyEnrollments(): Promise<Enrollment[]> {
    const data = await request<{ ok: boolean; enrollments: Enrollment[] }>('/api/courses/enrollments/');
    return data.enrollments || [];
  },
};

// ----------------- Assignments API -----------------
export const assignmentsApi = {
  async getMyAssignments(courseId?: string): Promise<LabAssignment[]> {
    const query = courseId ? `?university_course_id=${encodeURIComponent(courseId)}` : '';
    const data = await request<{ ok: boolean; assignments: LabAssignment[] }>(
      `/api/courses/assignments/${query}`
    );
    return data.assignments || [];
  },

  async getAssignmentDetail(assignmentId: string): Promise<LabAssignment> {
    const data = await request<{ ok: boolean; assignment: LabAssignment }>(
      `/api/courses/assignments/${assignmentId}/`
    );
    return data.assignment;
  },

  async evaluateAssignment(
    assignmentId: string,
    answers: Record<string, string>
  ): Promise<{
    ok: boolean;
    score: number;
    max_score: number;
    passed: boolean;
    attempt_number: number;
    breakdown: Array<{
      criterion: string;
      score: number;
      max_score: number;
      feedback: string;
      is_correct: boolean;
    }>;
    submitted_at: string;
    message: string;
  }> {
    return request(`/api/courses/assignments/${assignmentId}/evaluate/`, {
      method: 'POST',
      body: JSON.stringify(answers),
    });
  },

  async getAssignmentEvaluation(assignmentId: string): Promise<{
    ok: boolean;
    has_submission: boolean;
    evaluation?: {
      score: number;
      max_score: number;
      passed: boolean;
      attempt_number: number;
      breakdown: Array<{
        criterion: string;
        score: number;
        max_score: number;
        feedback: string;
        is_correct: boolean;
      }>;
      submitted_at: string;
    } | null;
  }> {
    return request(`/api/courses/assignments/${assignmentId}/evaluation/`);
  },
};

// ----------------- Lab Orchestrator API -----------------
export const labsApi = {
  async getMySessions(): Promise<LabSession[]> {
    const data = await request<{ ok: boolean; sessions: LabSession[] }>(
      '/api/lab-orchestrator/sessions/'
    );
    return (data.sessions || []).map((s) => ({
      ...s,
      nodes: (s.nodes || []).map((n) => ({
        ...n,
        name: n.name || n.component_name || 'node',
        role: n.role || (n.component_name?.includes('box') || n.component_name?.includes('pentest') ? 'attacker' : 'target'),
        status: n.status || (s.status === 'RUNNING' ? 'RUNNING' : 'STOPPED'),
        ip_address: n.ip_address || '',
        web_port: n.web_port || n.assigned_host_port || null,
        is_accessible_via_web: n.is_accessible_via_web ?? (n.component_name?.includes('target') || n.component_name?.includes('web')),
      })),
    }));
  },

  async getSessionDetail(sessionId: string): Promise<LabSession> {
    const data = await request<{ ok: boolean; session: LabSession }>(
      `/api/lab-orchestrator/sessions/${sessionId}/`
    );
    const session = data.session;
    if (session && session.nodes) {
      session.nodes = session.nodes.map((n) => ({
        ...n,
        name: n.name || n.component_name || 'node',
        role: n.role || (n.component_name?.includes('box') || n.component_name?.includes('pentest') ? 'attacker' : 'target'),
        status: n.status || (session.status === 'RUNNING' ? 'RUNNING' : 'STOPPED'),
        ip_address: n.ip_address || '',
        web_port: n.web_port || n.assigned_host_port || null,
        is_accessible_via_web: n.is_accessible_via_web ?? (n.component_name?.includes('target') || n.component_name?.includes('web')),
      }));
    }
    return session;
  },

  async requestSession(
    assignmentId: string
  ): Promise<{ ok: boolean; session: LabSession; reused: boolean }> {
    return request('/api/lab-orchestrator/sessions/', {
      method: 'POST',
      body: JSON.stringify({ assignment_id: assignmentId }),
    });
  },

  async stopSession(sessionId: string): Promise<{ ok: boolean; status: string }> {
    return request(`/api/lab-orchestrator/sessions/${sessionId}/stop/`, {
      method: 'POST',
    });
  },

  async cancelSession(sessionId: string): Promise<{ ok: boolean; status: string }> {
    return request(`/api/lab-orchestrator/sessions/${sessionId}/cancel/`, {
      method: 'POST',
    });
  },

  async sendHttpInterceptorRequest(
    sessionId: string,
    payload: {
      method: string;
      path: string;
      headers?: Record<string, string>;
      body?: string;
    }
  ): Promise<{
    ok: boolean;
    status_code: number;
    reason: string;
    duration_ms: number;
    response_headers: Record<string, string>;
    response_body: string;
    raw_request: string;
    raw_response: string;
    is_sqli_error: boolean;
    extracted_users: string[];
    error?: string;
  }> {
    return request(`/api/lab-orchestrator/sessions/${sessionId}/http-interceptor/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyFlag(
    sessionId: string,
    flag: string,
    taskId?: string
  ): Promise<{
    ok: boolean;
    valid: boolean;
    task?: {
      task_id: string;
      task_key: string;
      title: string;
      xp: number;
    };
    message: string;
    error?: string;
  }> {
    return request(`/api/lab-orchestrator/sessions/${sessionId}/verify-flag/`, {
      method: 'POST',
      body: JSON.stringify({ flag, task_id: taskId }),
    });
  },
};

export const labApi = labsApi;

// ----------------- Central Library Store -----------------
// Manages the rich educational catalog with real DB lab syncing
class LibraryStore {
  private items: LibraryItem[] = [...INITIAL_LIBRARY_ITEMS];

  getItems(): LibraryItem[] {
    return [...this.items];
  }

  getItemById(id: string): LibraryItem | undefined {
    return this.items.find((item) => item.id === id);
  }

  filter(filters: {
    domain?: SecurityDomain | 'ALL';
    type?: LibraryContentType | 'ALL';
    difficulty?: string | 'ALL';
    search?: string;
  }): LibraryItem[] {
    return this.items.filter((item) => {
      const matchDomain = !filters.domain || filters.domain === 'ALL' || item.domain === filters.domain;
      const matchType = !filters.type || filters.type === 'ALL' || item.content_type === filters.type;
      const matchDiff = !filters.difficulty || filters.difficulty === 'ALL' || item.difficulty === filters.difficulty;
      const matchSearch =
        !filters.search ||
        item.title.toLowerCase().includes(filters.search.toLowerCase()) ||
        item.description.toLowerCase().includes(filters.search.toLowerCase());
      return matchDomain && matchType && matchDiff && matchSearch;
    });
  }
}

export const libraryApi = new LibraryStore();

// ----------------- Proposals Store (Instructor & Admin) -----------------
class ProposalsStore {
  private proposals: ContentProposal[] = [...INITIAL_PROPOSALS];

  getProposals(): ContentProposal[] {
    return [...this.proposals];
  }

  createProposal(data: Omit<ContentProposal, 'id' | 'status' | 'created_at' | 'updated_at'>): ContentProposal {
    const newProposal: ContentProposal = {
      ...data,
      id: `prop-${Date.now()}`,
      status: 'under_review',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.proposals = [newProposal, ...this.proposals];
    return newProposal;
  }

  updateProposalStatus(id: string, status: ProposalStatus, reviewerNotes?: string): ContentProposal | null {
    const prop = this.proposals.find((p) => p.id === id);
    if (!prop) return null;
    prop.status = status;
    if (reviewerNotes) prop.reviewer_notes = reviewerNotes;
    prop.updated_at = new Date().toISOString();
    return prop;
  }
}

export const proposalsApi = new ProposalsStore();

// ----------------- Exams Store -----------------
export const examsApi = {
  async getMyExams(): Promise<Exam[]> {
    // جدول الاختبارات في الخادم لم يتم تفعيله أو نشر اختبارات به بعد؛ إرجاع مصفوفة فارغة صادقة
    return [];
  },
  async getExamById(id: string): Promise<Exam | undefined> {
    return undefined;
  },
};

// ----------------- Exercises Store -----------------
export const exercisesApi = {
  async getExercises(): Promise<Exercise[]> {
    // التمارين التفاعلية غير مدعومة بنماذج خلفية مستقلة حالياً؛ إرجاع مصفوفة فارغة صادقة
    return [];
  },
  async getExerciseById(id: string): Promise<Exercise | undefined> {
    return undefined;
  },
};

// ----------------- Student Progress API -----------------
export const progressApi = {
  async getProgress(): Promise<StudentProgressSummary> {
    return {
      completion_percentage: 0,
      activities_completed: 0,
      labs_completed: 0,
      exams_completed: 0,
      total_score: 0,
      max_possible_score: 0,
      domain_scores: {
        network: 0,
        web: 0,
        linux: 0,
        forensics: 0,
        soc: 0,
        crypto: 0,
      },
    };
  },
};

// ----------------- Universities & Bulk Import API -----------------
export interface UniversityInfo {
  id: string;
  name: string;
  code: string;
  description?: string;
  official_domain?: string;
  contact_email?: string;
  student_quota: number;
  current_students_count: number;
  remaining_quota: number;
  is_quota_exceeded: boolean;
  status: string;
  is_active: boolean;
}

export interface UniversityStudent {
  id: string;
  user_id: string;
  academic_number: string;
  username: string;
  full_name: string;
  email: string;
  department: string;
  major: string;
  academic_level: string;
  joined_at: string | null;
  status: string;
  is_active: boolean;
}

export interface BulkImportResult {
  success: boolean;
  total_rows: number;
  imported_count: number;
  skipped_count: number;
  quota_exceeded: boolean;
  remaining_quota_before: number;
  remaining_quota_after: number;
  errors: Array<{
    row_index: number;
    field: string;
    error: string;
    data?: any;
  }>;
  created_students: Array<{
    academic_number: string;
    full_name: string;
    email: string;
    username: string;
    temp_password: string;
    department: string;
    major: string;
    academic_level: string;
  }>;
}

export const universitiesApi = {
  async getUniversities(): Promise<UniversityInfo[]> {
    const res = await request<{ universities: UniversityInfo[] }>('/api/universities/');
    return res.universities || [];
  },

  async getCurrentUniversity(): Promise<UniversityInfo> {
    return await request<UniversityInfo>('/api/universities/current/');
  },

  async getUniversityStudents(
    universityId?: string,
    params?: { search?: string; department?: string; page?: number; page_size?: number }
  ): Promise<{
    university: UniversityInfo;
    total_count: number;
    total_pages: number;
    current_page: number;
    page_size: number;
    students: UniversityStudent[];
  }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.department) query.set('department', params.department);
    if (params?.page) query.set('page', params.page.toString());
    if (params?.page_size) query.set('page_size', params.page_size.toString());

    const endpoint = universityId
      ? `/api/universities/${universityId}/students/?${query.toString()}`
      : `/api/universities/students/?${query.toString()}`;

    return await request(endpoint);
  },

  async uploadBulkStudents(file: File, universityId?: string): Promise<BulkImportResult> {
    const formData = new FormData();
    formData.append('file', file);

    const endpoint = universityId
      ? `/api/universities/${universityId}/students/import/`
      : `/api/universities/students/import/`;

    let csrfToken = getCsrfToken();
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (csrfToken) {
      headers['X-CSRFToken'] = csrfToken;
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      headers,
      credentials: 'include',
    });

    const data = await response.json();
    return data;
  },

  getTemplateDownloadUrl(universityId?: string): string {
    return universityId
      ? `/api/universities/${universityId}/students/template/`
      : `/api/universities/template/`;
  },

  // ======== P-01: Create University ========
  async createUniversity(payload: {
    university: {
      name: string;
      code: string;
      country: string;
      city: string;
      contact_email?: string;
      contact_phone?: string;
      official_domain?: string;
      website?: string;
      description?: string;
    };
    admin: {
      first_name: string;
      last_name: string;
      email: string;
      username?: string;
    };
    verification: {
      verified: boolean;
      method: string;
      notes?: string;
    };
  }): Promise<{
    ok: boolean;
    university_id?: string;
    university_code?: string;
    university_name?: string;
    admin_username?: string;
    admin_user_id?: string;
    admin_email?: string;
    default_password?: string;
    errors?: string[];
    error?: string;
  }> {
    return request('/api/universities/create/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async resendInvitation(universityId: string): Promise<{
    ok: boolean;
    invitation_id?: string;
    invitation_expires_at?: string;
    admin_email?: string;
    _dev_invitation_token?: string;
    errors?: string[];
  }> {
    return request(`/api/universities/${universityId}/resend-invitation/`, {
      method: 'POST',
    });
  },

  async acceptInvitation(token: string, password: string): Promise<{
    ok: boolean;
    university_code?: string;
    university_name?: string;
    username?: string;
    errors?: string[];
  }> {
    return request('/api/universities/accept-invitation/', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    });
  },

  async getUniversitiesAdmin(params?: {
    search?: string;
    status?: string;
    section?: 'operational' | 'archived' | 'all';
    sort?: string;
    page?: number;
    page_size?: number;
  }): Promise<{
    ok: boolean;
    total_count: number;
    total_pages: number;
    current_page: number;
    stats?: {
      total_universities: number;
      active_universities: number;
      suspended_universities: number;
      archived_universities: number;
      newly_added_30d: number;
      total_active_students: number;
      total_active_instructors: number;
      total_courses: number;
    };
    universities: (UniversityInfo & {
      country: string;
      city: string;
      contact_phone?: string;
      website?: string;
      logo_url?: string | null;
      active_instructors_count?: number;
      courses_count?: number;
      active_sessions_count?: number;
      resource_usage_percent?: number | null;
      created_at: string;
      admin: {
        user_id: string;
        username: string;
        email: string;
        full_name: string;
        is_active: boolean;
        membership_status: string;
      } | null;
    })[];
  }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.status) query.set('status', params.status);
    if (params?.section) query.set('section', params.section);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.page) query.set('page', params.page.toString());
    if (params?.page_size) query.set('page_size', params.page_size.toString());
    return request(`/api/universities/admin/?${query.toString()}`);
  },

  async getUniversityAdminDetail(universityId: string): Promise<{
    ok: boolean;
    university: UniversityInfo & {
      country: string;
      city: string;
      contact_phone: string;
      website: string;
      logo_url: string | null;
      suspended_reason: string;
      suspended_at: string | null;
      session_policy: string;
      archived_reason: string;
      archived_at: string | null;
      created_at: string;
      updated_at: string;
      default_student_quota: number;
      quota_source: 'default' | 'customized';
      central_max_quota: number | null;
      quota_usage_percent: number | null;
      quota_last_changed_at: string | null;
    };
    administrator: {
      user_id: string;
      username: string;
      email: string;
      full_name: string;
      is_active: boolean;
      date_joined: string | null;
      last_login: string | null;
      membership_status: string;
    } | null;
    academic: {
      active_students: number;
      active_instructors: number;
      courses_total: number;
      courses_active: number;
      courses_inactive: number;
      extended_course_statuses_supported: boolean;
    };
    labs_resources: {
      active_sessions: number;
      running_environments: number;
      successful_executions: number;
      failed_executions: number;
      reserved_cpu_cores: number;
      reserved_memory_gb: number;
      platform_cpu_budget: number | null;
      platform_ram_budget_gb: number | null;
      historical_metrics_available: boolean;
    };
    recent_events: Array<{
      id: string;
      action: string;
      outcome: string;
      actor: string;
      created_at: string;
    }>;
    alerts: Array<{
      severity: string;
      title: string;
      description: string;
    }>;
    settings: Array<{
      key: string;
      label: string;
      value: string;
      classification: string;
      classification_label: string;
    }>;
    general_settings_history: Array<{
      id: string;
      change_type: string;
      action: string;
      setting_name: string;
      old_value: string;
      new_value: string;
      actor: string;
      reason: string;
      outcome: string;
      created_at: string;
    }>;
    branding?: UniversityBrandingPayload;
  }> {
    return request(`/api/universities/admin/${universityId}/`);
  },

  async getUniversityHistory(
    universityId: string,
    params?: { action?: string; outcome?: string }
  ): Promise<{
    ok: boolean;
    audit_logs: Array<{
      id: string;
      source: string;
      action: string;
      entity_type: string;
      entity_id: string | null;
      actor: string;
      outcome: string;
      metadata: Record<string, any>;
      created_at: string;
    }>;
    security_events: { available: boolean; items: any[]; note: string };
    operational_logs: { available: boolean; items: any[]; note: string };
  }> {
    const query = new URLSearchParams();
    if (params?.action) query.set('action', params.action);
    if (params?.outcome) query.set('outcome', params.outcome);
    return request(`/api/universities/admin/${universityId}/history/?${query.toString()}`);
  },

  async updateUniversityInfo(
    universityId: string,
    payload: { name: string; city: string }
  ): Promise<{ ok: boolean; message?: string; errors?: string[] }> {
    return request(`/api/universities/admin/${universityId}/update/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async suspendUniversity(
    universityId: string,
    payload: { reason: string; session_policy: 'immediate' | 'grace_period' }
  ): Promise<{ ok: boolean; message?: string; errors?: string[] }> {
    return request(`/api/universities/admin/${universityId}/suspend/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async activateUniversity(
    universityId: string
  ): Promise<{ ok: boolean; message?: string; errors?: string[] }> {
    return request(`/api/universities/admin/${universityId}/activate/`, {
      method: 'POST',
    });
  },

  async archiveUniversity(
    universityId: string,
    payload: { reason: string }
  ): Promise<{ ok: boolean; message?: string; errors?: string[] }> {
    return request(`/api/universities/admin/${universityId}/archive/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async restoreUniversity(
    universityId: string,
    payload: {
      administrative_approval: boolean;
      relationship_verified: boolean;
      operational_readiness: boolean;
      admin_account_verified: boolean;
      approval_reference: string;
    }
  ): Promise<{ ok: boolean; message?: string; errors?: string[] }> {
    return request(`/api/universities/admin/${universityId}/restore/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async resetUniversityAdminPassword(universityId: string): Promise<{
    ok: boolean;
    username?: string;
    email?: string;
    new_password?: string;
    errors?: string[];
  }> {
    return request(`/api/universities/admin/${universityId}/reset-admin-password/`, {
      method: 'POST',
    });
  },

  async updateGeneralSettings(
    universityId: string,
    payload: {
      name?: string;
      city?: string;
      student_quota?: number;
      quota_reason?: string;
      expected_updated_at?: string;
    }
  ): Promise<{
    ok: boolean;
    message?: string;
    warnings?: string[];
    stale_data?: boolean;
    errors?: string[];
  }> {
    return request(`/api/universities/admin/${universityId}/general-settings/`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async restoreDefaultQuota(
    universityId: string,
    payload?: { reason?: string; expected_updated_at?: string }
  ): Promise<{
    ok: boolean;
    message?: string;
    warnings?: string[];
    stale_data?: boolean;
    errors?: string[];
  }> {
    return request(`/api/universities/admin/${universityId}/restore-quota/`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  },

  async getBranding(universityId?: string | null): Promise<{
    ok: boolean;
    branding: UniversityBrandingPayload;
  }> {
    const scope = universityId || 'current';
    return request(`/api/universities/${scope}/branding/`);
  },

  async updateProfileImage(
    universityId: string | null | undefined,
    formData: FormData
  ): Promise<{
    ok: boolean;
    message?: string;
    errors?: string[];
    branding?: UniversityBrandingPayload;
  }> {
    const scope = universityId || 'current';
    return postMultipart(`/api/universities/${scope}/profile-image/`, formData);
  },

  async removeProfileImage(universityId?: string | null): Promise<{
    ok: boolean;
    message?: string;
    errors?: string[];
    branding?: UniversityBrandingPayload;
  }> {
    const scope = universityId || 'current';
    return request(`/api/universities/${scope}/profile-image/`, {
      method: 'DELETE',
    });
  },

  async saveBrandingDraft(
    universityId: string | null | undefined,
    formData: FormData
  ): Promise<{
    ok: boolean;
    message?: string;
    stale_data?: boolean;
    errors?: string[];
    branding?: UniversityBrandingPayload;
  }> {
    const scope = universityId || 'current';
    return postMultipart(`/api/universities/${scope}/branding/draft/`, formData);
  },

  async publishBranding(
    universityId?: string | null,
    expectedUpdatedAt?: string
  ): Promise<{
    ok: boolean;
    message?: string;
    stale_data?: boolean;
    errors?: string[];
    branding?: UniversityBrandingPayload;
  }> {
    const scope = universityId || 'current';
    return request(`/api/universities/${scope}/branding/publish/`, {
      method: 'POST',
      body: JSON.stringify({ expected_updated_at: expectedUpdatedAt }),
    });
  },

  async restoreDefaultBranding(
    universityId?: string | null,
    reason?: string,
    expectedUpdatedAt?: string
  ): Promise<{
    ok: boolean;
    message?: string;
    stale_data?: boolean;
    errors?: string[];
    branding?: UniversityBrandingPayload;
  }> {
    const scope = universityId || 'current';
    return request(`/api/universities/${scope}/branding/restore/`, {
      method: 'POST',
      body: JSON.stringify({
        reason: reason || '',
        expected_updated_at: expectedUpdatedAt,
      }),
    });
  },
};

export interface UniversityBrandingFields {
  brand_logo_url: string | null;
  cover_image_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
}

export interface UniversityBrandingPayload {
  university_id: string;
  university_name: string;
  university_code: string;
  university_status: string;
  profile_image_url: string | null;
  status: 'default' | 'draft' | 'published';
  source: 'default' | 'customized';
  published: UniversityBrandingFields;
  draft: UniversityBrandingFields;
  defaults: {
    primary_color: string;
    secondary_color: string;
    accent_color: string;
  };
  published_at: string | null;
  updated_at: string;
  history: Array<{
    id: string;
    action: string;
    actor: string;
    outcome: string;
    metadata: Record<string, unknown>;
    created_at: string;
  }>;
}

async function postMultipart<T = any>(url: string, formData: FormData): Promise<T> {
  const csrfToken = getCsrfToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (csrfToken) headers['X-CSRFToken'] = csrfToken;

  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: formData,
  });
  const data = await response.json().catch(() => ({ ok: false, errors: ['تعذر قراءة استجابة الخادم.'] }));
  if (!response.ok) {
    const errMsg =
      (Array.isArray(data.errors) && data.errors[0]) ||
      data.error ||
      `HTTP ${response.status}`;
    const err = new Error(errMsg) as Error & { payload?: any; status?: number };
    err.payload = data;
    err.status = response.status;
    throw err;
  }
  return data;
}

// ----------------- Platform Administrator Dashboard API (VCTPL-UX-PA-001) -----------------
export type DashboardPeriodKey = 'today' | '7d' | '30d' | 'custom';

export interface PlatformOverviewResponse {
  ok: boolean;
  measured_at: string;
  period: { key: string; start: string; end: string };
  universities: {
    total: number;
    active: number;
    suspended: number;
    archived: number | null;
    archived_supported: boolean;
    newly_added: number;
    active_percentage: number | null;
    distribution: Array<{ status: string; label: string; count: number }>;
  };
  academic: {
    active_students: number;
    new_students: number;
    active_instructors: number;
    courses: {
      total: number;
      active: number;
      inactive: number;
      suspended: number | null;
      archived: number | null;
      extended_statuses_supported: boolean;
    };
    students_by_university: Array<{
      university_id: string;
      university_code: string;
      university_name: string;
      active_students: number;
    }>;
    student_registration_trend: Array<{ date: string; count: number }>;
  };
}

export interface PlatformLabsResourcesResponse {
  ok: boolean;
  measured_at: string;
  host_last_heartbeat: string | null;
  refresh_interval_seconds: number;
  period: { key: string; start: string; end: string };
  sessions: {
    active_sessions: number;
    queued_sessions: number;
    provisioning_sessions: number;
    running_environments: number;
    total_executions: number;
    successful_executions: number;
    failed_executions: number;
  };
  resources: {
    cpu: {
      available_to_measure: boolean;
      unit: string;
      total_budget?: number;
      used?: number;
      available?: number;
      utilization_percent?: number | null;
      reason?: string;
    };
    ram: {
      available_to_measure: boolean;
      unit: string;
      total_budget_gb?: number;
      used_gb?: number;
      available_gb?: number;
      utilization_percent?: number | null;
      reason?: string;
    };
    storage: {
      available_to_measure: boolean;
      unit: string;
      total_gb?: number;
      used_gb?: number;
      available_gb?: number;
      utilization_percent?: number | null;
      reason?: string;
    };
    containers: {
      max_limit: number | null;
      allocated: number;
      available: number | null;
    };
    by_university: Array<{
      university_id: string;
      university_name: string;
      university_code: string;
      cpu_cores: number;
      memory_gb: number;
      active_sessions: number;
    }>;
    historical_metrics_available: boolean;
    historical_metrics_note: string;
  };
}

export interface PlatformServiceItem {
  id: string;
  name: string;
  status: 'operational' | 'degraded' | 'down' | 'unknown';
  checked_at: string;
  details: string;
}

export interface PlatformHealthResponse {
  ok: boolean;
  measured_at: string;
  refresh_interval_seconds: number;
  overall_status: 'healthy' | 'degraded' | 'critical';
  overall_label: string;
  services: PlatformServiceItem[];
}

export interface PlatformAlertItem {
  id: string;
  title: string;
  category: string;
  category_label: string;
  severity: 'critical' | 'warning' | 'info';
  detected_at: string;
  description: string;
  entity: string;
  status: string;
  target_section: string;
}

export interface PlatformAlertsResponse {
  ok: boolean;
  measured_at: string;
  refresh_interval_seconds: number;
  counts: { critical: number; warning: number; info: number; total: number };
  alerts: PlatformAlertItem[];
  dedicated_alert_center_available: boolean;
  note: string;
}

export interface PlatformActivityItem {
  id: string;
  action: string;
  action_label: string;
  description: string;
  entity_type: string;
  actor: string;
  outcome: string;
  created_at: string;
  source: string;
}

export interface PlatformActivitiesResponse {
  ok: boolean;
  measured_at: string;
  activities: PlatformActivityItem[];
  sources_status: {
    audit_logs: boolean;
    security_events: boolean;
    operational_logs: boolean;
  };
}

export const platformDashboardApi = {
  async getOverview(params?: {
    period?: DashboardPeriodKey;
    start?: string;
    end?: string;
    refresh?: boolean;
  }): Promise<PlatformOverviewResponse> {
    const query = new URLSearchParams();
    if (params?.period) query.set('period', params.period);
    if (params?.start) query.set('start', params.start);
    if (params?.end) query.set('end', params.end);
    if (params?.refresh) query.set('refresh', '1');
    return request<PlatformOverviewResponse>(`/api/platform-dashboard/overview/?${query.toString()}`);
  },

  async getLabsResources(params?: {
    period?: DashboardPeriodKey;
    start?: string;
    end?: string;
  }): Promise<PlatformLabsResourcesResponse> {
    const query = new URLSearchParams();
    if (params?.period) query.set('period', params.period);
    if (params?.start) query.set('start', params.start);
    if (params?.end) query.set('end', params.end);
    return request<PlatformLabsResourcesResponse>(`/api/platform-dashboard/labs-resources/?${query.toString()}`);
  },

  async getHealth(): Promise<PlatformHealthResponse> {
    return request<PlatformHealthResponse>('/api/platform-dashboard/health/');
  },

  async getAlerts(): Promise<PlatformAlertsResponse> {
    return request<PlatformAlertsResponse>('/api/platform-dashboard/alerts/');
  },

  async getActivities(limit = 10): Promise<PlatformActivitiesResponse> {
    return request<PlatformActivitiesResponse>(`/api/platform-dashboard/activities/?limit=${limit}`);
  },
};


