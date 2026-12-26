'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Link2, Plus, TrendingUp } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { Button, DataTable, StatCard, StatusBadge, TextInput } from '../DesignSystemComponents';

interface OverviewResponse {
  campuses: Array<{ id: string; code: string; name: string }>;
  departments: Array<{ id: string; code: string; name: string }>;
  programmes: Array<{ id: string; code: string; name: string; degreeLevel: string }>;
  courses: Array<{ id: string; code: string; name: string }>;
  regulations: Array<{ id: string; name: string; year: number }>;
  academicYears: Array<{ id: string; name: string; isCurrent: boolean; semesters?: Array<{ id: string; number: number }> }>;
  batches: Array<{ id: string; startYear: number; endYear: number }>;
  sections: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; code: string; name: string; credits: number }>;
  allocations: Array<{ id: string; subject?: { code: string; name: string } }>;
}

export function AdminAcademicSetupPanel({
  focusTab = 'departments',
  onToast,
}: {
  focusTab?: string;
  onToast: (msg: string) => void;
}) {
  const [task, setTask] = useState(focusTab);
  const [fromSection, setFromSection] = useState('');
  const [ov, setOv] = useState<OverviewResponse | null>(null);
  const [parents, setParents] = useState<Array<{ id: string; fullName: string; email: string; children: Array<{ id: string; relationship: string; verified: boolean; student?: { fullName: string; registerNumber: string } }> }>>([]);
  const [students, setStudents] = useState<Array<{ id: string; registerNumber: string; fullName: string; sectionId: string }>>([]);
  const [faculty, setFaculty] = useState<Array<{ id: string; fullName: string; email: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [deptForm, setDeptForm] = useState({ code: '', name: '' });
  const [progForm, setProgForm] = useState({ code: '', name: '', degreeLevel: 'UG', departmentId: '' });
  const [ayForm, setAyForm] = useState({ name: '2026-27', startDate: '2026-07-01', endDate: '2027-05-31', isCurrent: true });
  const [semNumber, setSemNumber] = useState('5');
  const [secName, setSecName] = useState('CSE-B');
  const [subjForm, setSubjForm] = useState({ code: '', name: '', credits: '3', departmentId: '' });
  const [allocForm, setAllocForm] = useState({ facultyUserId: '', subjectId: '', sectionId: '' });
  const [parentLinkForm, setParentLinkForm] = useState({ parentId: '', studentId: '', relationship: 'MOTHER' });
  const [promoTargetSec, setPromoTargetSec] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [o, p, s, f] = await Promise.all([
        apiFetch<OverviewResponse>('/setup/overview'),
        apiFetch<typeof parents>('/college/parents').catch(() => []),
        apiFetch<typeof students>('/college/students').catch(() => []),
        apiFetch<typeof faculty>('/college/faculty').catch(() => []),
      ]);
      setOv(o);
      setParents(p);
      setStudents(s);
      setFaculty(f);
      if (o.departments[0]) {
        setProgForm((prev) => ({ ...prev, departmentId: prev.departmentId || o.departments[0].id }));
        setSubjForm((prev) => ({ ...prev, departmentId: prev.departmentId || o.departments[0].id }));
      }
      if (o.sections[0]) {
        setFromSection((prev) => prev || o.sections[0].id);
        setAllocForm((prev) => ({ ...prev, sectionId: prev.sectionId || o.sections[0].id }));
      }
      if (o.subjects[0]) setAllocForm((prev) => ({ ...prev, subjectId: prev.subjectId || o.subjects[0].id }));
      if (f[0]) setAllocForm((prev) => ({ ...prev, facultyUserId: prev.facultyUserId || f[0].id }));
      if (p[0]) setParentLinkForm((prev) => ({ ...prev, parentId: prev.parentId || p[0].id }));
      if (s[0]) setParentLinkForm((prev) => ({ ...prev, studentId: prev.studentId || s[0].id }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not load setup overview');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTask(focusTab);
    void load();
  }, [focusTab]);

  if (loading) return <div role="status" className="text-sm text-muted">Loading setup…</div>;
  if (!ov) return <Button onClick={() => void load()}>Try again</Button>;

  const tasks = ['departments', 'programmes'].includes(focusTab)
    ? [['departments', 'Department'], ['programmes', 'Programme']]
    : [['academic-years', 'Academic year'], ['semesters', 'Semester'], ['sections', 'Class']];
  tasks.push(['subject', 'Subject'], ['teacher', 'Assign teacher'], ['parent', 'Link parent'], ['promote', 'Move class']);
  const selectClass = 'rounded-lg border border-border bg-bg px-3 py-2 text-sm';

  return (
    <div className="campus-setup space-y-4">
      <div role="group" aria-label="Choose a task" className="flex flex-wrap gap-2">
        {tasks.map(([id, label]) => (
          <Button key={id} type="button" aria-pressed={task === id} variant={task === id ? 'primary' : 'secondary'} onClick={() => setTask(id)}>
            {label}
          </Button>
        ))}
      </div>
      <div hidden={task !== 'departments'} className="max-w-2xl">
        <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/departments', {
                  method: 'POST',
                  body: JSON.stringify({ campusId: ov.campuses[0]?.id || 'cmp-main', code: deptForm.code, name: deptForm.name }),
                });
                onToast(`Department ${deptForm.code} added`);
                setDeptForm({ code: '', name: '' });
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to create department');
              }
            }}
            className="space-y-3 rounded-xl border border-border bg-surface p-5"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <Building2 className="h-4 w-4 text-primary" aria-hidden="true" /> Create Department
            </div>
            <TextInput id="ad-d-code" label="Code" required placeholder="e.g. CIVIL" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} />
            <TextInput id="ad-d-name" label="Department Name" required placeholder="e.g. Civil Engineering" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} />
            <Button type="submit"><Plus className="h-4 w-4" /> Save Department</Button>
          </form>
      </div>
      <div hidden={task !== 'programmes'} className="max-w-2xl">
        <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/programmes', {
                  method: 'POST',
                  body: JSON.stringify(progForm),
                });
                onToast(`Programme ${progForm.code} created`);
                setProgForm({ ...progForm, code: '', name: '' });
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to create programme');
              }
            }}
            className="space-y-3 rounded-xl border border-border bg-surface p-5"
          >
            <div className="text-sm font-bold text-text">Add a programme</div>
            <select aria-label="Department" value={progForm.departmentId} onChange={(e) => setProgForm({ ...progForm, departmentId: e.target.value })} className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm">
              {ov.departments.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
            </select>
            <TextInput id="ad-p-code" label="Code" required placeholder="e.g. ME-CSE" value={progForm.code} onChange={(e) => setProgForm({ ...progForm, code: e.target.value })} />
            <TextInput id="ad-p-name" label="Programme Title" required placeholder="e.g. M.E. Computer Science" value={progForm.name} onChange={(e) => setProgForm({ ...progForm, name: e.target.value })} />
            <select aria-label="Level" value={progForm.degreeLevel} onChange={(e) => setProgForm({ ...progForm, degreeLevel: e.target.value })} className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm">
              <option value="UG">Undergraduate (UG)</option>
              <option value="PG">Postgraduate (PG)</option>
              <option value="PHD">Ph.D.</option>
            </select>
            <Button type="submit"><Plus className="h-4 w-4" /> Save Programme</Button>
          </form>
      </div>
      <div hidden={task !== 'academic-years'} className="max-w-2xl">
        <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/academic-years', { method: 'POST', body: JSON.stringify(ayForm) });
                onToast(`Academic year ${ayForm.name} saved`);
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to save academic year');
              }
            }}
            className="space-y-3 rounded-xl border border-border bg-surface p-5"
          >
            <div className="text-sm font-bold text-text">Add Academic Year</div>
            <TextInput id="ay-name" label="Name" value={ayForm.name} onChange={(e) => setAyForm({ ...ayForm, name: e.target.value })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput id="ay-start" label="Start date" type="date" required value={ayForm.startDate} onChange={e => setAyForm({ ...ayForm, startDate: e.target.value })} />
              <TextInput id="ay-end" label="End date" type="date" required min={ayForm.startDate} value={ayForm.endDate} onChange={e => setAyForm({ ...ayForm, endDate: e.target.value })} />
            </div>
            <label className="block"><input type="checkbox" checked={ayForm.isCurrent} onChange={e => setAyForm({ ...ayForm, isCurrent: e.target.checked })} /> Set as current year</label>
            <Button type="submit">Save Year</Button>
          </form>
      </div>
      <div hidden={task !== 'semesters'} className="max-w-2xl">
        <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/semesters', {
                  method: 'POST',
                  body: JSON.stringify({ academicYearId: ov.academicYears[0]?.id || 'ay-26', number: Number(semNumber) }),
                });
                onToast(`Semester ${semNumber} added`);
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to create semester');
              }
            }}
            className="space-y-3 rounded-xl border border-border bg-surface p-5"
          >
            <div className="text-sm font-bold text-text">Add Semester to Current Year</div>
            <TextInput id="sem-no" label="Semester Number (1-8)" type="number" value={semNumber} onChange={(e) => setSemNumber(e.target.value)} />
            <Button type="submit">Add Semester</Button>
          </form>
      </div>
      <div hidden={task !== 'sections'} className="max-w-2xl">
        <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/sections', {
                  method: 'POST',
                  body: JSON.stringify({ batchId: ov.batches[0]?.id || 'bat-24', name: secName }),
                });
                onToast(`Section ${secName} created`);
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to create section');
              }
            }}
            className="space-y-3 rounded-xl border border-border bg-surface p-5"
          >
            <div className="text-sm font-bold text-text">Add Section / Class</div>
            <TextInput id="sec-nm" label="Section Name" value={secName} onChange={(e) => setSecName(e.target.value)} />
            <Button type="submit">Create Section</Button>
          </form>
      </div>
      <div hidden={task !== 'subject'} className="max-w-2xl">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiFetch('/setup/subjects', {
                method: 'POST',
                body: JSON.stringify({ ...subjForm, credits: Number(subjForm.credits) || 3 }),
              });
              onToast(`Subject ${subjForm.code} added`);
              setSubjForm({ ...subjForm, code: '', name: '' });
              await load();
            } catch (err) {
              onToast(err instanceof Error ? err.message : 'Subject creation failed');
            }
          }}
          className="space-y-3 rounded-xl border border-border bg-surface p-5"
        >
          <div className="text-sm font-bold text-text">Add a subject</div>
          <div className="grid grid-cols-2 gap-2">
            <TextInput id="sub-code" label="Subject Code" required placeholder="CS3551" value={subjForm.code} onChange={(e) => setSubjForm({ ...subjForm, code: e.target.value })} />
            <TextInput id="sub-cr" label="Credits" type="number" value={subjForm.credits} onChange={(e) => setSubjForm({ ...subjForm, credits: e.target.value })} />
          </div>
          <label className="block">Department
            <select className={selectClass} required value={subjForm.departmentId} onChange={(e) => setSubjForm({ ...subjForm, departmentId: e.target.value })}>
              {ov.departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <TextInput id="sub-name" label="Subject Name" required placeholder="Distributed Computing" value={subjForm.name} onChange={(e) => setSubjForm({ ...subjForm, name: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit">Save Subject</Button>
            </div>
        </form>
      </div>
      <div hidden={task !== 'teacher'} className="max-w-2xl">
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-semibold">Assign a teacher</h2>
          <label className="block">Teacher
            <select className={selectClass} value={allocForm.facultyUserId} onChange={e => setAllocForm({ ...allocForm, facultyUserId: e.target.value })}>
              <option value="">Choose a Teacher</option>
              {faculty.map(item => <option value={item.id} key={item.id}>{item.fullName}</option>)}
            </select>
          </label>
          <label className="block">Subject
            <select className={selectClass} value={allocForm.subjectId} onChange={e => setAllocForm({ ...allocForm, subjectId: e.target.value })}>
              <option value="">Choose a Subject</option>
              {ov.subjects.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="block">Class
            <select className={selectClass} value={allocForm.sectionId} onChange={e => setAllocForm({ ...allocForm, sectionId: e.target.value })}>
              <option value="">Choose a Class</option>
              {ov.sections.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
<Button
              type="button" disabled={!allocForm.facultyUserId || !allocForm.subjectId || !allocForm.sectionId}
              onClick={async () => {
                try {
                  await apiFetch('/setup/allocations', { method: 'POST', body: JSON.stringify(allocForm) });
                  onToast('Faculty allocated to subject & section');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Allocation failed');
                }
              }}
            >
              Assign teacher
            </Button>
        </div>
      </div>
      <div hidden={task !== 'parent'} className="max-w-2xl">
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-text">
            <Link2 className="h-4 w-4 text-primary" aria-hidden="true" /> Link a parent to a student
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label>Parent<select aria-label="Parent" value={parentLinkForm.parentId} onChange={(e) => setParentLinkForm({ ...parentLinkForm, parentId: e.target.value })} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
              {parents.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
            </select></label>
            <label>Student<select aria-label="Student" value={parentLinkForm.studentId} onChange={(e) => setParentLinkForm({ ...parentLinkForm, studentId: e.target.value })} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
              {students.map((s) => <option key={s.id} value={s.id}>{s.registerNumber} • {s.fullName}</option>)}
            </select></label>
          </div>
          <label className="block">Relationship
            <select className={selectClass} value={parentLinkForm.relationship} onChange={e => setParentLinkForm({ ...parentLinkForm, relationship: e.target.value })}>
              <option value="MOTHER">Mother</option>
              <option value="FATHER">Father</option>
              <option value="GUARDIAN">Guardian</option>
            </select>
          </label>
          <p>Check both names before verifying.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!parentLinkForm.parentId || !parentLinkForm.studentId}
              onClick={async () => {
                try {
                  await apiFetch('/college/parent/link', { method: 'POST', body: JSON.stringify({ ...parentLinkForm, verified: true }) });
                  onToast('Parent verified link created');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Link failed');
                }
              }}
            >
              Link &amp; Verify Parent
            </Button>
          </div>
        </div>
      </div>
      <div hidden={task !== 'promote'} className="max-w-2xl">
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5"><h2 className="font-semibold">Move a whole class</h2><label className="block">From
            <select value={fromSection} className={selectClass} onChange={e => setFromSection(e.target.value)}>
              <option value="">Choose a class</option>
              {ov.sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label><label className="block">To
            <select value={promoTargetSec} className={selectClass} onChange={e => setPromoTargetSec(e.target.value)}>
              <option value="">Choose a class</option>
              {ov.sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <Button disabled={!fromSection || !promoTargetSec || fromSection === promoTargetSec}
              onClick={async () => {
                try {
                  const destination = ov.sections.find(s => s.id === promoTargetSec);
                  const origin = ov.sections.find(s => s.id === fromSection);
                  if (!origin || !destination || !window.confirm(`Move the whole class from ${origin.name} to ${destination.name}?`)) return;
                  const res = await apiFetch<{ promoted: number; held: number }>('/college/students/promote', {
                    method: 'POST',
                    body: JSON.stringify({ fromSectionId: fromSection, toSectionId: promoTargetSec, holdStudentIds: [] }),
                  });
                  onToast(`Promoted ${res.promoted} students (${res.held} held)`);
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Promotion failed');
                }
              }}
            >
              <TrendingUp className="h-4 w-4" /> Move class
            </Button></div>
      </div>
      <details>
        <summary>College totals and department list</summary>
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Departments" value={ov.departments.length} hint="Active units" />
        <StatCard label="Programmes" value={ov.programmes.length} hint="UG & PG degrees" />
        <StatCard label="Sections" value={ov.sections.length} hint="Classes" />
        <StatCard label="Subjects" value={ov.subjects.length} hint={`${ov.allocations.length} faculty allocations`} />
      </div>

      <DataTable
        rows={ov.departments.map((d) => ({ id: d.id, code: d.code, name: d.name, type: 'Department' }))}
        exportFile="campus_departments.csv"
        columns={[
          { key: 'code', label: 'Code' },
          { key: 'name', label: 'Department Name' },
          { key: 'type', label: 'Status', render: () => <StatusBadge label="ACTIVE" tone="success" /> },
        ]}
      />
      </details>
    </div>
  );
}
