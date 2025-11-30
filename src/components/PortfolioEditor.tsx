import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';

type Portfolio = {
  name: string;
  summary: string;       // 간단 소개
  skills: string;        // 쉼표로 구분 문자열로 저장
  experience: string;    // 경력
  activities: string;    // 주요 활동
  /**
   * 포트폴리오 상단에 표시될 사용자 프로필 사진. DataURL 형식으로 저장됩니다.
   */
  photo?: string;
  /**
   * 포트폴리오에 포함할 이미지 목록입니다. 업로드된 파일을 DataURL로 변환하여 줄바꿈(\n)으로 구분한 문자열로 저장합니다.
   */
  images?: string;
  /**
   * 외부 링크 목록 (예: GitHub, Notion 등).
   * 쉼표 또는 줄바꿈으로 구분된 문자열로 입력합니다.
   */
  links?: string;
};

const DEFAULT: Portfolio = {
  name: '',
  summary: '',
  skills: '',
  experience: '',
  activities: '',
  photo: '',
  images: '',
  links: '',
};

interface Props {
  uid: string;
  defaultName?: string;  
  defaultEmail?: string; 
}

const PortfolioEditor: React.FC<Props> = ({ uid, defaultName }) => {
  // 단일 문서: users/{uid}/portfolio/profile
  const docRef = doc(db, 'users', uid, 'portfolio', 'profile');

  const [value, setValue] = useState<Portfolio>(DEFAULT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 최초 로드
  useEffect(() => {
    const run = async () => {
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data() as Partial<Portfolio>;
          setValue({
            name: data.name ?? defaultName ?? '',
            summary: data.summary ?? '',
            skills: data.skills ?? '',
            experience: data.experience ?? '',
            activities: data.activities ?? '',
            photo: data.photo ?? '',
            images: data.images ?? '',
            links: data.links ?? '',
          });
        } else {
          // 문서가 없으면 기본값 이름만 채움
          setValue((v) => ({ ...v, name: defaultName ?? '' }));
        }
      } finally {
        setLoading(false);
      }
    };
    run();
    
  }, [uid]);

  const onChange =
    (key: keyof Portfolio) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setValue((prev) => ({ ...prev, [key]: e.target.value }));
    };

  /**
   * 이미지 파일을 선택했을 때 호출됩니다. 선택된 이미지를 DataURL로 변환하여 images 필드에 추가합니다.
   */
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    // 이미 존재하는 이미지 목록을 배열로 변환
    const existing = (value.images || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        existing.push(result);
        // 줄바꿈으로 join하여 저장. DataURL 내부의 쉼표를 분리 기준으로 사용하지 않음.
        setValue((prev) => ({ ...prev, images: existing.join('\n') }));
      };
      reader.readAsDataURL(file);
    });
    // reset input so same file can be chosen again
    e.target.value = '';
  };

  /**
   * 프로필 사진을 업로드합니다. 한 장만 선택되며 DataURL로 변환하여 photo 필드에 저장합니다.
   */
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setValue((prev) => ({ ...prev, photo: result }));
    };
    reader.readAsDataURL(file);
    // reset input
    e.target.value = '';
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await setDoc(docRef, value, { merge: true });
      alert('포트폴리오가 저장되었습니다.');
    } catch (e) {
      console.error(e);
      alert('저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('포트폴리오를 정말 삭제할까요?')) return;
    try {
      await deleteDoc(docRef);
      setValue({ ...DEFAULT, name: defaultName ?? '' });
      alert('삭제 완료');
    } catch (e) {
      console.error(e);
      alert('삭제 실패');
    }
  };

  if (loading) {
    return <div className="info-box">포트폴리오 불러오는 중…</div>;
  }

  return (
    <div className="form-box">
      <h3>포트폴리오</h3>

      {/* 프로필 사진 업로드 및 미리보기 */}
      <div className="input-group">
        <label>프로필 사진</label>
        {value.photo ? (
          <div style={{ marginBottom: '0.5rem' }}>
            <img
              src={value.photo}
              alt="profile"
              style={{ maxWidth: '160px', maxHeight: '160px', borderRadius: '50%', objectFit: 'cover' }}
            />
          </div>
        ) : (
          <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>아직 업로드된 프로필 사진이 없습니다.</p>
        )}
        <input
          type="file"
          accept="image/*"
          onChange={handlePhotoUpload}
          className="input"
        />
        <p style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>• 프로필 사진을 업로드하세요. 원형 썸네일로 미리보기됩니다.</p>
      </div>

      <div className="input-group">
        <label>성명</label>
        <input className="input" value={value.name} onChange={onChange('name')} placeholder="이름을 입력하세요" />
      </div>

      <div className="input-group">
        <label>간단 소개</label>
        <textarea className="input" value={value.summary} onChange={onChange('summary')} placeholder="간단한 자기소개" />
      </div>

      <div className="input-group">
        <label>보유 기술 및 자격증</label>
        <textarea
          className="input"
          value={value.skills}
          onChange={onChange('skills')}
          placeholder="예) Java, Spring, React, MySQL"
        />
        <p style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>
          • 쉼표로 구분해 적어도 되고, 여러 줄로 적어도 됩니다.
        </p>
      </div>

      <div className="input-group">
        <label>경력</label>
        <textarea className="input" value={value.experience} onChange={onChange('experience')} placeholder="인턴/근무/동아리 등" />
      </div>

      <div className="input-group">
        <label>주요 활동</label>
        <textarea
          className="input"
          value={value.activities}
          onChange={onChange('activities')}
          placeholder="프로젝트/공모전 등 중요한 활동"
        />
      </div>

      {/* 기타 이미지 업로드 */}
      <div className="input-group">
        <label>이미지</label>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageUpload}
          className="input"
        />
        <p style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>
          • 여러 이미지를 선택하면 아래에 미리보기로 표시됩니다. 저장 후에는 이미지만 확인할 수 있습니다.
        </p>
        {/* 업로드된 이미지 미리보기 */}
        {value.images &&
          value.images
            .split('\n')
            .map((img) => img.trim())
            .filter(Boolean)
            .map((img, idx) => (
              <img
                key={idx}
                src={img}
                alt={`portfolio-img-${idx}`}
                style={{ maxWidth: '120px', maxHeight: '120px', marginRight: '0.5rem', marginTop: '0.5rem', borderRadius: '4px', cursor: 'pointer' }}
                onClick={() => window.open(img, '_blank')}
              />
            ))}
      </div>

      {/* 외부 링크 입력 */}
      <div className="input-group">
        <label>외부 링크 (GitHub/Notion 등)</label>
        <textarea
          className="input"
          value={value.links || ''}
          onChange={onChange('links')}
          placeholder="링크를 쉼표 또는 줄바꿈으로 구분하여 입력하세요"
        />
        <p style={{ marginTop: 6, fontSize: 12, color: '#6b7280' }}>
          • 예: https://github.com/username/project, https://www.notion.so/... 
        </p>

        {/* 입력된 링크 미리보기: 쉼표 또는 줄바꿈으로 분리하여 클릭 가능한 링크로 보여줍니다. */}
        {value.links &&
          value.links
            .split(/[,\n]/)
            .map((l) => l.trim())
            .filter(Boolean)
            .map((l, idx) => (
              <div key={idx} style={{ marginTop: '0.25rem' }}>
                <a href={l} target="_blank" rel="noopener noreferrer" style={{ color: '#2563eb', textDecoration: 'underline' }}>
                  {l}
                </a>
              </div>
            ))}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button className="button button-primary" onClick={handleSave} disabled={saving} style={{ width: 'auto' }}>
          {saving ? '저장 중…' : '저장'}
        </button>
        <button className="button button-danger" onClick={handleDelete} type="button" style={{ width: 'auto' }}>
          삭제
        </button>
      </div>
    </div>
  );
};

export default PortfolioEditor;
