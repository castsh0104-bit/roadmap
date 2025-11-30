import React, { useEffect, useState } from 'react';
import type { UserProfile, MyActivity, Activity, ActivityWithMatchRate, Competency } from '../types';
import { db } from '../firebase';
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
  documentId,
} from 'firebase/firestore';
import ActivityCard from '../components/ActivityCard';
import PortfolioEditor from '../components/PortfolioEditor';

interface MyPageProps {
  userProfile: UserProfile;
  uid: string;
  onToggleLike: (id: string) => void;
  onBack: () => void;
}

const MyPage: React.FC<MyPageProps> = ({ userProfile, uid, onToggleLike, onBack }) => {
  

  const [activeTab, setActiveTab] = useState<'info' | 'history' | 'likes' | 'portfolio'>('info');

  
  // 역량 입력을 관리하기 위한 상태: 각 스킬명과 숙련도(상/중/하)
  const [competencyEntries, setCompetencyEntries] = useState<Competency[]>(userProfile.competencies || []);
  const [myActivities, setMyActivities] = useState<MyActivity[]>(userProfile.completedActivities || []);
  const [message, setMessage] = useState('');
  const [newActivityType, setNewActivityType] = useState<'인턴' | '공모전' | '자격증' | '기타'>('인턴');
  const [newActivityTitle, setNewActivityTitle] = useState('');
  const [newActivityDate, setNewActivityDate] = useState('');
  const [newActivityDesc, setNewActivityDesc] = useState('');
  const [likedActivities, setLikedActivities] = useState<ActivityWithMatchRate[]>([]);
  const [isLikeLoading, setIsLikeLoading] = useState(false);

  /**
   * 사용자의 역량과 활동의 요구 역량을 비교하여 구직 매칭률(0~100)을 계산합니다.
   */
  const getJobMatchRate = (activity: Activity, userCompetencies: Competency[]): number => {
    if (!userCompetencies?.length || !activity.requiredCompetencies?.length) return 0;
    const weightMap: Record<'상' | '중' | '하', number> = {
      '상': 1,
      '중': 0.66,
      '하': 0.33,
    };
    let total = 0;
    for (const req of activity.requiredCompetencies) {
      const match = userCompetencies.find((uc) => uc.name.toLowerCase() === req.toLowerCase());
      if (match) {
        total += weightMap[match.level];
      }
    }
    return Math.round((total / activity.requiredCompetencies.length) * 100);
  };

  // 관심 활동 불러오기
  useEffect(() => {
    if (activeTab !== 'likes') return;

    const fetchLiked = async () => {
      setIsLikeLoading(true);
      const likedIds = userProfile.likedActivityIds || [];
      if (likedIds.length === 0) {
        setLikedActivities([]);
        setIsLikeLoading(false);
        return;
      }
      try {
        const activitiesRef = collection(db, 'activities');
        const MAX_IN = 10;
        const all: ActivityWithMatchRate[] = [];
        for (let i = 0; i < likedIds.length; i += MAX_IN) {
          const chunk = likedIds.slice(i, i + MAX_IN);
          const q = query(activitiesRef, where(documentId(), 'in', chunk));
          const snap = await getDocs(q);
          snap.forEach((docSnap) => {
            const act = { id: docSnap.id, ...docSnap.data() } as Activity;
            const rate = getJobMatchRate(act, userProfile.competencies || []);
            const level = rate > 70 ? '상' : rate > 40 ? '중' : '하';
            all.push({
              ...act,
              jobMatchRate: rate,
              matchLevel: level,
            });
          });
        }
        setLikedActivities(all);
      } catch (e) {
        console.error(e);
        setLikedActivities([]);
      } finally {
        setIsLikeLoading(false);
      }
    };

    fetchLiked();
  }, [activeTab, userProfile]);

  // 역량 입력 UI가 변경되어 getPlaceholderText는 더 이상 사용하지 않습니다.
  const getPlaceholderText = () => '';

  const handleCompetencyUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const userRef = doc(db, 'users', uid);
      await setDoc(userRef, { competencies: competencyEntries }, { merge: true });
      setMessage('역량 정보가 성공적으로 업데이트되었습니다!');
      setTimeout(() => setMessage(''), 2000);
    } catch (e) {
      console.error(e);
      setMessage('업데이트에 실패했습니다.');
    }
  };

  // 역량 목록에 새 항목 추가
  const handleAddCompetency = () => {
    setCompetencyEntries((prev) => [...prev, { name: '', level: '상' }]);
  };

  // 역량 항목 삭제
  const handleRemoveCompetency = (index: number) => {
    setCompetencyEntries((prev) => prev.filter((_, i) => i !== index));
  };

  // 역량 이름 수정
  const handleCompetencyNameChange = (index: number, value: string) => {
    setCompetencyEntries((prev) => prev.map((c, i) => (i === index ? { ...c, name: value } : c)));
  };

  // 역량 숙련도 수정
  const handleCompetencyLevelChange = (index: number, level: '상' | '중' | '하') => {
    setCompetencyEntries((prev) => prev.map((c, i) => (i === index ? { ...c, level } : c)));
  };

  const handleAddActivity = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newActivityTitle.trim() || !newActivityDate.trim()) {
      alert('활동 이름과 기간은 필수입니다.');
      return;
    }
    const newAct: MyActivity = {
      id: `act_${Date.now()}`,
      type: newActivityType,
      title: newActivityTitle.trim(),
      date: newActivityDate.trim(),
      description: newActivityDesc.trim(),
    };
    const updated = [...myActivities, newAct];
    try {
      const userRef = doc(db, 'users', uid);
      await setDoc(userRef, { completedActivities: updated }, { merge: true });
      setMyActivities(updated);
      setNewActivityType('인턴');
      setNewActivityTitle('');
      setNewActivityDate('');
      setNewActivityDesc('');
    } catch (e) {
      console.error(e);
      alert('활동 추가에 실패했습니다.');
    }
  };

  const handleDeleteActivity = async (id: string) => {
    if (!window.confirm('정말 삭제할까요?')) return;
    const updated = myActivities.filter((a) => a.id !== id);
    try {
      const userRef = doc(db, 'users', uid);
      await setDoc(userRef, { completedActivities: updated }, { merge: true });
      setMyActivities(updated);
    } catch (e) {
      console.error(e);
      alert('삭제 실패');
    }
  };

  
  return (
    <div className="mypage-container">
      <div className="mypage-header">
        <h2 className="mypage-title">마이페이지</h2>
        <button onClick={onBack} type="button" className="button button-secondary">
          대시보드로 돌아가기
        </button>
      </div>

      <div className="tab-menu">
        <button
          onClick={() => setActiveTab('info')}
          className={`tab-button ${activeTab === 'info' ? 'active' : ''}`}
        >
          내 정보
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`tab-button ${activeTab === 'history' ? 'active' : ''}`}
        >
          나의 활동 기록
        </button>
        <button
          onClick={() => setActiveTab('likes')}
          className={`tab-button ${activeTab === 'likes' ? 'active' : ''}`}
        >
          관심 활동
        </button>
        <button
          onClick={() => setActiveTab('portfolio')}
          className={`tab-button ${activeTab === 'portfolio' ? 'active' : ''}`}
        >
          포트폴리오
        </button>
      </div>

      {activeTab === 'info' && (
        <div>
          <div className="info-box">
            <h3>기본 정보</h3>
            <p><strong>이름:</strong> {userProfile.name}</p>
            <p><strong>이메일:</strong> {userProfile.email}</p>
            <p>
              <strong>학기:</strong>{' '}
              {userProfile.semester
                ? (() => {
                    const [g, s] = userProfile.semester!.split('-');
                    if (g === '5' || userProfile.grade === 5) return '졸업생';
                    return `${g}학년 ${s}학기`;
                  })()
                : userProfile.grade === 5
                ? '졸업생'
                : `${userProfile.grade}학년`}
            </p>
            <p><strong>전공 계열:</strong> {userProfile.major}</p>
          </div>
          <form onSubmit={handleCompetencyUpdate} className="auth-form-container form-box">
            <h3>나의 역량 수정</h3>
            <div className="input-group">
              <label>나의 스킬</label>
              {competencyEntries.length === 0 ? (
                <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>추가 버튼을 눌러 스킬을 입력하세요.</p>
              ) : (
                competencyEntries.map((c, idx) => (
                  <div
                    key={idx}
                    style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}
                  >
                    <input
                      className="input"
                      style={{ flex: 1 }}
                      placeholder="스킬명"
                      value={c.name}
                      onChange={(e) => handleCompetencyNameChange(idx, e.target.value)}
                    />
                    <select
                      className="input"
                      style={{ width: '120px' }}
                      value={c.level}
                      onChange={(e) => handleCompetencyLevelChange(idx, e.target.value as '상' | '중' | '하')}
                    >
                      <option value="상">상</option>
                      <option value="중">중</option>
                      <option value="하">하</option>
                    </select>
                    <button
                      type="button"
                      className="button button-danger"
                      onClick={() => handleRemoveCompetency(idx)}
                      style={{ padding: '0.25rem 0.5rem' }}
                    >
                      삭제
                    </button>
                  </div>
                ))
              )}
              <button
                type="button"
                className="button button-secondary"
                onClick={handleAddCompetency}
                style={{ width: 'auto', marginTop: '0.5rem' }}
              >
                스킬 추가
              </button>
            </div>
            <button type="submit" className="button button-primary" style={{ width: 'auto' }}>
              역량 정보 저장하기
            </button>
            {message && (
              <p style={{ marginTop: '1rem', fontWeight: 600, color: '#16a34a' }}>{message}</p>
            )}
          </form>
        </div>
      )}

      {activeTab === 'history' && (
        <div>
          <form onSubmit={handleAddActivity} className="auth-form-container form-box">
            <h3>새 활동 추가하기</h3>
            <div className="input-group">
              <label>활동 종류</label>
              <select
                value={newActivityType}
                onChange={(e) => setNewActivityType(e.target.value as any)}
                className="input"
              >
                <option value="인턴">인턴</option>
                <option value="공모전">공모전</option>
                <option value="자격증">자격증</option>
                <option value="기타">기타</option>
              </select>
            </div>
            <div className="input-group">
              <label>활동 이름</label>
              <input
                value={newActivityTitle}
                onChange={(e) => setNewActivityTitle(e.target.value)}
                className="input"
                required
              />
            </div>
            <div className="input-group">
              <label>활동 기간</label>
              <input
                value={newActivityDate}
                onChange={(e) => setNewActivityDate(e.target.value)}
                className="input"
                required
              />
            </div>
            <div className="input-group">
              <label>간단한 설명</label>
              <textarea
                value={newActivityDesc}
                onChange={(e) => setNewActivityDesc(e.target.value)}
                className="input"
                style={{ minHeight: 80 }}
              />
            </div>
            <button type="submit" className="button button-primary" style={{ width: 'auto' }}>
              활동 기록 추가
            </button>
          </form>

          <h3 className="mypage-title" style={{ fontSize: '1.25rem' }}>
            완료한 활동 목록
          </h3>
          {myActivities.length > 0 ? (
            myActivities.map((act) => (
              <div key={act.id} className="activity-list-item">
                <span className="activity-type-badge">{act.type}</span>
                <h4 className="activity-title">{act.title}</h4>
                <p className="activity-date">{act.date}</p>
                <p className="activity-desc">{act.description}</p>
                <button onClick={() => handleDeleteActivity(act.id)} className="delete-button">
                  &times;
                </button>
              </div>
            ))
          ) : (
            <div className="info-box" style={{ textAlign: 'center' }}>
              <p>아직 기록된 활동이 없습니다. 새 활동을 추가해보세요!</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'likes' && (
        <div>
          <h3 className="mypage-title" style={{ fontSize: '1.25rem' }}>내가 관심있는 활동</h3>
          {isLikeLoading ? (
            <div className="info-box" style={{ textAlign: 'center' }}>
              <p>관심 활동을 불러오는 중입니다...</p>
            </div>
          ) : likedActivities.length > 0 ? (
            <div className="activity-grid">
              {likedActivities.map((act) => (
                <ActivityCard
                  key={act.id}
                  activity={act}
                  // 관심 활동 탭에서는 사용자 프로필의 역량(Competency 배열)을 그대로 전달합니다.
                  userCompetencies={userProfile.competencies || []}
                  isLiked={(userProfile.likedActivityIds || []).includes(act.id)}
                  onToggleLike={onToggleLike}
                />
              ))}
            </div>
          ) : (
            <div className="info-box" style={{ textAlign: 'center' }}>
              <p>아직 관심 활동으로 표시한 내역이 없습니다.</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'portfolio' && (
        <PortfolioEditor uid={uid} defaultName={userProfile.name} />
      )}
    </div>
  );
};

export default MyPage;
