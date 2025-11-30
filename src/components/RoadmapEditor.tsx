import React, { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import type { RoadmapStep } from '../types';

const MAJORS = ['컴퓨터공학/소프트웨어', '기계공학', '전자전기공학', '화학공학'] as const;
type Major = (typeof MAJORS)[number];

const mapMajorToDocId = (m: string) => m.replace('/', ',');

// 기본 로드맵 단계. 학년과 학기 모두 정의합니다. 학기 형식은 "학년-학기"로 저장합니다.
const emptyStep: RoadmapStep = {
  grade: 1,
  semester: '1-1',
  title: '',
  description: '',
  recommendations: [],
  recommendedCompetencies: [],
};

const RoadmapEditor: React.FC = () => {
  const [major, setMajor] = useState<Major>('컴퓨터공학/소프트웨어');
  const [steps, setSteps] = useState<RoadmapStep[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [form, setForm] = useState<RoadmapStep>(emptyStep);
  // 검색하려는 학기. 예: "1-1", "2-2". 빈 문자열이면 전체 학기를 표시합니다.
  const [searchSemester, setSearchSemester] = useState<string>('');

  // 로드맵 불러오기
  const fetchRoadmap = async (m: string) => {
    setIsLoading(true);
    try {
      const id = mapMajorToDocId(m);
      const ref = doc(db, 'roadmaps', id);
      const snap = await getDoc(ref);
      const s = snap.exists() ? ((snap.data().steps || []) as RoadmapStep[]) : [];
      setSteps(s);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRoadmap(major);
  }, [major]);

  // 선택된 학기에 따라 리스트를 필터링합니다. searchSemester가 비어 있으면 전체 학기를 표시합니다.
  const filtered = useMemo(
    () =>
      searchSemester
        ? steps.filter((s) => s.semester === searchSemester)
        : steps,
    [steps, searchSemester],
  );

  
  const updateFormField = (k: keyof RoadmapStep, v: any) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const parseLines = (raw: string) =>
    raw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  
  const startEdit = (idx: number) => {
    setEditingIndex(idx);
    setForm({ ...steps[idx] });
  };

  
  const resetForm = () => {
    setEditingIndex(null);
    setForm(emptyStep);
  };

  
  const saveStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      alert('제목은 필수입니다.');
      return;
    }
    // 학년 및 학기 정보를 정수로 추출합니다.
    const gradeNum = Number(form.grade);
    // 학기가 문자열로 전달될 수도 있으므로 이를 우선 사용하고, 없으면 grade+학기 선택을 조합합니다.
    let semesterStr: string;
    if (form.semester) {
      semesterStr = form.semester;
    } else {
      // grade가 5면 학기를 0으로 설정하여 졸업생으로 취급합니다.
      const term = gradeNum === 5 ? 0 : (form as any).term || 1;
      semesterStr = `${gradeNum}-${term}`;
    }
    const payload: RoadmapStep = {
      grade: gradeNum,
      semester: semesterStr,
      title: form.title.trim(),
      description: form.description.trim(),
      recommendations: Array.isArray(form.recommendations)
        ? form.recommendations
        : parseLines(String(form.recommendations || '')),
      recommendedCompetencies: Array.isArray(form.recommendedCompetencies)
        ? form.recommendedCompetencies
        : parseLines(String(form.recommendedCompetencies || '')),
    };
    const next = [...steps];
    if (editingIndex !== null) next[editingIndex] = payload;
    else next.push(payload);
    // 학년과 학기(숫자) 기준으로 오름차순 정렬
    next.sort((a, b) => {
      const [ga, ta] = a.semester ? a.semester.split('-').map((s) => Number(s)) : [a.grade || 0, 0];
      const [gb, tb] = b.semester ? b.semester.split('-').map((s) => Number(s)) : [b.grade || 0, 0];
      if (ga !== gb) return ga - gb;
      return ta - tb;
    });
    const id = mapMajorToDocId(major);
    await setDoc(doc(db, 'roadmaps', id), { steps: next }, { merge: true });
    setSteps(next);
    resetForm();
  };

  const deleteStep = async (idx: number) => {
    if (!confirm('정말 삭제할까요?')) return;
    const next = steps.filter((_, i) => i !== idx);
    const id = mapMajorToDocId(major);
    await setDoc(doc(db, 'roadmaps', id), { steps: next }, { merge: true });
    setSteps(next);
    if (editingIndex === idx) resetForm();
  };

  return (
    <div className="info-box" style={{ marginTop: '2rem' }}>
      <h3 style={{ marginTop: 0, marginBottom: '1rem' }}>로드맵 관리</h3>

      {/* 상단 컨트롤바 */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem', alignItems: 'center' }}>
        <select
          className="input"
          value={major}
          onChange={(e) => setMajor(e.target.value as Major)}
          style={{ width: 240 }}
        >
          {MAJORS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          className="input"
          value={searchSemester}
          onChange={(e) => setSearchSemester(e.target.value)}
          style={{ width: 200 }}
        >
          <option value="">전체 학기</option>
          <option value="1-1">1학년 1학기</option>
          <option value="1-2">1학년 2학기</option>
          <option value="2-1">2학년 1학기</option>
          <option value="2-2">2학년 2학기</option>
          <option value="3-1">3학년 1학기</option>
          <option value="3-2">3학년 2학기</option>
          <option value="4-1">4학년 1학기</option>
          <option value="4-2">4학년 2학기</option>
          <option value="5-0">졸업생</option>
        </select>

        <span style={{ marginLeft: 'auto', color: '#6b7280', fontSize: '0.875rem' }}>
          {isLoading ? '불러오는 중…' : `총 ${filtered.length}개`}
        </span>

      </div>

      {/* 목록 */}
      <div className="admin-grid" style={{ marginBottom: '1.5rem' }}>
        {filtered.length ? (
          filtered.map((s, i) => (
            <div key={i} className="activity-card">
              <span className="activity-type-badge">
                {(() => {
                  // 학기 정보가 있는 경우 학년+학기, 학년이 5면 졸업생
                  if (s.semester) {
                    const [gStr, termStr] = s.semester.split('-');
                    const g = Number(gStr);
                    const t = Number(termStr);
                    if (g === 5 || s.grade === 5) return '졸업생';
                    return `${g}학년 ${t}학기`;
                  }
                  // 학기 정보가 없으면 학년 기반
                  return s.grade === 5 ? '졸업생' : `${s.grade}학년`;
                })()}
              </span>
              <h4 className="activity-title">{s.title}</h4>
              <p className="activity-content">{s.description}</p>

              <h5 style={{ marginTop: '0.5rem' }}>추천 활동</h5>
              <ul style={{ paddingLeft: 20, marginTop: 4 }}>
                {(s.recommendations || []).map((r, idx) => (
                  <li key={idx} style={{ marginBottom: 4 }}>
                    {r}
                  </li>
                ))}
              </ul>

              <div style={{ marginTop: '0.75rem' }}>
                <h5>추천 역량</h5>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {(s.recommendedCompetencies || []).map((c) => (
                    <span key={c} className="skill-tag">
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <button className="button button-secondary" onClick={() => startEdit(steps.indexOf(s))}>
                  수정
                </button>
                <button className="button button-danger" onClick={() => deleteStep(steps.indexOf(s))}>
                  삭제
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="info-box" style={{ gridColumn: '1 / -1', textAlign: 'center' }}>
            {isLoading ? '불러오는 중…' : '로드맵 항목이 없습니다.'}
          </div>
        )}
      </div>

      {/* 폼 */}
      <form onSubmit={saveStep} className="form-box" style={{ margin: 0 }}>
        <h4 style={{ marginTop: 0 }}>{editingIndex !== null ? '로드맵 수정' : '로드맵 추가'}</h4>

        {/* 학년 및 학기 선택 */}
        <div className="input-group" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 120px' }}>
            <label>학년</label>
            <select
              className="input"
              value={form.grade}
              onChange={(e) => {
                const newGrade = Number(e.target.value);
                // 학년을 업데이트하고, 학기 문자열도 함께 조정합니다.
                updateFormField('grade', newGrade);
                // 현재 학기 부분을 추출하여 새로운 학기 문자열 생성
                const [, currentTermStr] = (form.semester || `${form.grade}-1`).split('-');
                const termNum = newGrade === 5 ? 0 : Number(currentTermStr) || 1;
                updateFormField('semester', `${newGrade}-${termNum}`);
              }}
              required
            >
              <option value={1}>1학년</option>
              <option value={2}>2학년</option>
              <option value={3}>3학년</option>
              <option value={4}>4학년</option>
              <option value={5}>졸업생</option>
            </select>
          </div>
          {/* 학년이 졸업생(5)일 때는 학기 선택을 숨김 */}
          {form.grade !== 5 && (
            <div style={{ flex: '1 1 120px' }}>
              <label>학기</label>
              <select
                className="input"
                // 학기 값은 semester 문자열에서 두 번째 부분을 사용합니다.
                value={(form.semester || `${form.grade}-1`).split('-')[1]}
                onChange={(e) => {
                  const term = Number(e.target.value);
                  const g = form.grade || 1;
                  updateFormField('semester', `${g}-${term}`);
                }}
              >
                <option value={1}>1학기</option>
                <option value={2}>2학기</option>
              </select>
            </div>
          )}
        </div>

        <div className="input-group">
          <label>제목</label>
          <input
            className="input"
            value={form.title}
            onChange={(e) => updateFormField('title', e.target.value)}
            placeholder="예: 프로그래밍 기초 다지기"
            required
          />
        </div>

        <div className="input-group">
          <label>설명</label>
          <textarea
            className="input"
            value={form.description}
            onChange={(e) => updateFormField('description', e.target.value)}
            placeholder="해당 학년 로드맵에 대한 간단한 설명"
          />
        </div>

        <div className="input-group">
          <label>추천 활동 (줄바꿈으로 구분)</label>
          <textarea
            className="input"
            value={Array.isArray(form.recommendations) ? form.recommendations.join('\n') : (form.recommendations as any)}
            onChange={(e) => updateFormField('recommendations', e.target.value)}
            placeholder={'예:\nC언어/Python 프로그래밍 수업 수강\n동아리 활동'}
            style={{ minHeight: 100 }}
          />
        </div>

        <div className="input-group">
          <label>추천 역량 (줄바꿈으로 구분)</label>
          <textarea
            className="input"
            value={
              Array.isArray(form.recommendedCompetencies)
                ? form.recommendedCompetencies.join('\n')
                : (form.recommendedCompetencies as any)
            }
            onChange={(e) => updateFormField('recommendedCompetencies', e.target.value)}
            placeholder={'예:\npython\nc'}
            style={{ minHeight: 100 }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="submit" className="button button-primary" style={{ width: 'auto' }}>
            {editingIndex !== null ? '수정하기' : '추가하기'}
          </button>
          {editingIndex !== null && (
            <button type="button" className="button button-secondary" onClick={resetForm}>
              수정 취소
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

export default RoadmapEditor;
