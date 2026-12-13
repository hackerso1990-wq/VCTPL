export interface University {
  id: string;
  code: string;
  name: string;
}

export interface StudentProfile {
  id: string;
  student_number: string;
  department: string | null;
  academic_level: string | null;
  university_code: string;
}

export interface InstructorProfile {
  id: string;
  employee_number: string | null;
  department: string | null;
  job_title: string | null;
  university_code: string;
}

export interface Membership {
  id: string;
  university: University;
  membership_type: 'student' | 'instructor' | 'admin' | 'university_admin';
  status: string;
  joined_at: string | null;
}

export interface Role {
  id: string;
  name: string;
  code: string;
  is_system_role: boolean;
  university_code: string | null;
}

export interface User {
  id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser?: boolean;
  memberships: Membership[];
  roles: Role[];
  permissions: string[];
  student_profile: StudentProfile | null;
  instructor_profile: InstructorProfile | null;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  description: string | null;
  labs_count?: number;
  offerings_count?: number;
  university?: University;
  credit_hours?: number;
  department?: string;
  academic_year?: string;
  term?: string;
  section_code?: string;
  enrollment_type?: 'university_assigned' | 'self_paced';
  domain?: SecurityDomain;
  difficulty?: DifficultyLevel;
  duration_weeks?: number;
  banner_gradient?: string;
  image_url?: string;
  educational_objectives?: string[];
  learning_outcomes?: string[];
  academic_level?: string;
  prerequisites?: string[];
  units_count?: number;
  syllabus_units?: CourseUnit[];
}

export interface CourseUnit {
  id: string;
  unit_number: number;
  title: string;
  description: string;
  topics: CourseTopic[];
}

export interface CourseTopic {
  id: string;
  topic_number: number;
  title: string;
  type: 'lecture' | 'lab' | 'exercise' | 'quiz';
  duration_minutes: number;
  is_completed?: boolean;
  linked_item_id?: string;
}

export interface UniversityCourse {
  id: string;
  academic_year: string;
  term: string;
  section_code: string;
  status: string;
  university: University;
  course: Course;
}

export interface Enrollment {
  id: string;
  status: string;
  enrolled_at: string | null;
  university_course: UniversityCourse;
  course?: Course;
}

// ----------------- Central Library Types -----------------
export type SecurityDomain =
  | 'network'
  | 'web'
  | 'linux'
  | 'forensics'
  | 'soc'
  | 'crypto';

export type LibraryContentType =
  | 'lesson'        // دروس تفاعلية
  | 'simulation'    // محاكاة داخل المتصفح
  | 'lab'           // لابات عملية
  | 'exercise'      // تمارين تطبيقية
  | 'quiz';         // اختبارات وتقييمات

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export type AccessStatus =
  | 'public'             // متاح للجميع (دروس ومحاكاة)
  | 'login_required'    // يتطلب تسجيل الدخول
  | 'enrolled_only'     // محصور بالمسجلين في المقرر الأكاديمي
  | 'maintenance';      // قيد الصيانة مؤقتاً

export interface LibraryItem {
  id: string;
  title: string;
  description: string;
  domain: SecurityDomain;
  content_type: LibraryContentType;
  difficulty: DifficultyLevel;
  educational_objectives: string[];
  prerequisites: string[];
  estimated_duration_minutes: number;
  access_status: AccessStatus;
  is_playable_in_browser: boolean;
  requires_docker: boolean;
  docker_assignment_id?: string;
  published_at: string;
  course_code?: string;
}

// ----------------- Hands-on Lab & Container Types -----------------
export interface ScenarioComponent {
  id: string;
  component_name: string;
  docker_image: string;
  cpu_limit: number;
  memory_limit: string;
  internal_port: number;
  is_accessible_via_web: boolean;
}

export interface LabScenario {
  id: string;
  title: string;
  description: string;
  difficulty?: string;
  time_limit_seconds: number;
  components?: ScenarioComponent[];
}

export interface LabAssignment {
  id: string;
  title: string;
  description?: string;
  lab_name: string;
  difficulty: string;
  instructions: string;
  max_score: number;
  max_attempts?: number;
  available_from: string | null;
  due_at: string | null;
  due_date?: string | null;
  time_limit_seconds: number;
  university_course_id: string;
  course_code: string;
  section_code: string;
  scenario_id: string;
  course?: {
    id: string;
    code: string;
    title: string;
    section: string;
    university: string;
  };
  components?: ScenarioComponent[];
}

export type SessionLifecycleStatus =
  | 'REQUESTED'
  | 'QUEUED'
  | 'PROVISIONING'
  | 'READY'
  | 'RUNNING'
  | 'DISCONNECTED'
  | 'STOPPING'
  | 'STOPPED'
  | 'FAILED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface LabContainerNode {
  id: string;
  component_name: string;
  name?: string;
  role?: string;
  label?: string;
  description?: string;
  services?: string[];
  actions?: string[];
  status?: string;
  ip_address?: string;
  assigned_host_port: string | null;
  docker_container_id?: string;
  component?: ScenarioComponent;
  ram_limit_mb?: number;
  cpu_limit?: string | number;
  memory_limit?: string;
  web_port?: string | null;
  is_accessible_via_web?: boolean;
  proxy_url?: string | null;
  has_desktop?: boolean;
  internal_port?: number;
}

export interface LabSession {
  id: string;
  assignment_id: string;
  scenario_id: string;
  status: SessionLifecycleStatus;
  queue_position: number;
  started_at: string | null;
  expires_at: string;
  cleanup_status: string;
  created_at: string;
  nodes?: LabContainerNode[];
  scenario_title?: string;
  course_code?: string;
}

// ----------------- Exams & Quizzes Types -----------------
export interface Exam {
  id: string;
  title: string;
  description: string;
  course_code: string;
  course_title: string;
  duration_seconds: number;       // مدة المحاولة
  available_from: string | null;  // نافذة الإتاحة - البداية
  available_until: string | null; // نافذة الإتاحة - النهاية
  max_attempts: number;
  attempts_count?: number;
  max_score: number;
  passing_score: number;
  status: 'SCHEDULED' | 'OPEN' | 'CLOSED';
  questions_count: number;
}

export interface ExamAttempt {
  id: string;
  exam_id: string;
  attempt_number: number;
  started_at: string;
  expires_at: string;
  score: number | null;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';
}

// ----------------- Exercises Types -----------------
export interface Exercise {
  id: string;
  title: string;
  description: string;
  domain: SecurityDomain;
  difficulty: DifficultyLevel;
  recommended_duration_minutes: number;
  mandatory_time_limit_minutes?: number; // إن وجد حد إلزامي
  instructions: string[];
  hints: string[];
  max_score: number;
  is_completed?: boolean;
}

// ----------------- Proposal Types -----------------
export type ProposalStatus =
  | 'draft'               // مسودة
  | 'under_review'        // قيد المراجعة
  | 'needs_info'          // يحتاج إلى معلومات
  | 'accepted_for_dev'    // مقبول للتطوير
  | 'in_prep'             // قيد الإعداد
  | 'in_testing'          // قيد الاختبار
  | 'published'           // منشور
  | 'deferred'            // مؤجل
  | 'rejected';           // مرفوض

export interface ContentProposal {
  id: string;
  requester_id: string;
  requester_name: string;
  requester_role: string;
  title: string;
  domain: SecurityDomain;
  content_type: LibraryContentType;
  description: string;
  educational_objectives: string;
  difficulty: DifficultyLevel;
  prerequisites: string;
  linked_course_code?: string;
  justification: string;
  references?: string;
  status: ProposalStatus;
  reviewer_notes?: string;
  created_at: string;
  updated_at: string;
}

// ----------------- Unified Lab Contract & Evaluation Types -----------------
export type LabArchetype = 'terminal' | 'desktop' | 'application' | 'network';

export interface LabTaskSpec {
  id: string;
  task_key?: string;
  title: string;
  description: string;
  xp: number;
  completed?: boolean;
  hint?: string;
  submission_type?: 'flag' | 'text' | 'file' | 'automated';
  flagAnswer?: string;
}

export interface LabCheatsheetItem {
  cmd: string;
  desc: string;
}

export interface LabEvaluationSpec {
  lab_code?: string;
  title?: string;
  archetype?: LabArchetype;
  scenario_description?: string;
  educational_objectives?: string[];
  tasks?: LabTaskSpec[];
  cheatsheet?: LabCheatsheetItem[];
  target_service?: {
    component_name: string;
    internal_port: number;
    protocol: 'http' | 'https' | 'tcp';
    path?: string;
  };
}

export interface FlagSubmissionRecord {
  id: string;
  task_id: string;
  task_title: string;
  submitted_flag: string;
  is_valid: boolean;
  status: 'accepted' | 'rejected' | 'under_review';
  awarded_xp: number;
  submitted_at: string;
  feedback?: string;
}

// ----------------- Student Progress Types -----------------
export interface StudentProgressSummary {
  completion_percentage: number;
  activities_completed: number;
  labs_completed: number;
  exams_completed: number;
  total_score: number;
  max_possible_score: number;
  domain_scores: Record<SecurityDomain, number>;
  flag_submissions?: FlagSubmissionRecord[];
  competencies?: {
    code: string;
    title: string;
    domain: string;
    mastery_level: 'novice' | 'intermediate' | 'advanced' | 'expert';
    verified_evidence_count: number;
    score: number;
  }[];
}
