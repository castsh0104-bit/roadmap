import { Timestamp } from 'firebase/firestore';

export interface MyActivity {
  id: string;
  type: '인턴' | '공모전' | '자격증' | '기타';
  title: string;
  date: string;
  description: string;
}

export interface UserProfile {
  name: string;
  email: string;
  /**
   * 사용자가 보유한 역량과 해당 숙련도입니다.
   * name: 스킬명, level: 숙련도(상/중/하)
   */
  competencies: Competency[];
  /**
   * 학기 정보 (예: "1-1" = 1학년 1학기, "3-2" = 3학년 2학기).
   * 기존 자료와의 호환성을 위해 학년은 grade 필드를 통해 여전히 저장됩니다.
   */
  semester?: string;
  grade?: number;
  major?: string;
  completedActivities?: MyActivity[];
  likedActivityIds?: string[];
  role?: string; // "admin" 
}

/**
 * 사용자 역량 구조. 스킬명과 숙련도로 구성됩니다.
 */
export interface Competency {
  name: string;
  level: '상' | '중' | '하';
}

export type ActivityCategory = '채용' | '인턴' | '공모전' | '자격증';

export interface Activity {
  id: string;
  title: string;
  content: string;
  requiredCompetencies: string[];
  companyName: string;
  employmentType: string;
  location: string;
  applicationDeadline: Timestamp;
  createdAt: Timestamp;
  targetMajors: string[];
  category: ActivityCategory;
  applyUrl?: string; 
}

export interface ActivityWithMatchRate extends Activity {
  /**
   * 사용자의 역량과 활동 사이의 구직 매칭률입니다.
   * 0~100% 범위의 값으로 저장합니다.
   */
  jobMatchRate: number;
  /**
   * 매칭률을 기반으로 한 등급입니다.
   * high(상), medium(중), low(하) 값을 사용합니다.
   */
  matchLevel: '상' | '중' | '하';
}

export interface RoadmapStep {
  /**
   * 로드맵 단계의 학기 정보입니다. 예: "1-1" = 1학년 1학기.
   * 기존 로드맵 데이터와의 호환성을 위해 grade 값을 함께 사용할 수 있습니다.
   */
  semester?: string;
  grade?: number;
  title: string;
  description: string;
  recommendations: string[];
  recommendedCompetencies: string[];
}

