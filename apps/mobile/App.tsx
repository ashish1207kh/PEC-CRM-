import {Directory,NativeMarks,Growth,Requests,MarkDecision,AcademicsMobile,ServiceAccessMobile} from './src/Operations';
import {CampChamp} from './src/CampChamp';
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './src/auth/tokenStorage';
import { API_BASE } from './src/config/env';

interface AuthUser {
  institutionId: string;
  id: string;
  fullName: string;
  email: string;
  role: Role;
  availableRoles?: Role[];
  institutionName?: string;
}

interface MarketingFunnelSummary {
  totals: {
    totalCampaigns: number;
    totalSpendPaise: number;
    totalLeads: number;
    totalAdmitted: number;
    overallConversionRate: string;
  };
}

interface LeadQueueItem {
  id: string;
  applicantName: string;
  courseInterest: string;
  stage: string;
  source: string;
  contactOptOut?: boolean;
  handoffStatus?: string | null;
}

interface StudentRow {
  id: string;
  registerNumber: string;
  fullName: string;
  section?: { name?: string };
}

interface AttendanceSummary {
  percentage: number;
  total: number;
  present: number;
  shortage?: boolean;
  attendanceCode?: string;
}

interface MarkRow {
  studentId?:string;
  id: string;
  assessmentName?: string;
  assessment?: { name?: string };
  score: number;
  grade?: string;
  state: string;
}

interface InvoiceRow {
  id: string;
  title: string;
  amountPaise: number;
  status: string;
  receiptNo?: string;
}

interface AttendanceSessionRow {
  id: string;
  sectionId: string;
  subjectId: string;
  qrToken?: string;
  state: string;
}

const FACULTY_STAFF_ROLES: Role[] = [Role.FACULTY, Role.CLASS_ADVISOR, Role.HOD];

export default function App() {
  const [institutionCode, setInstitutionCode] = useState('PEC01');
  const [email, setEmail] = useState('');
  const [totpCode,setTotpCode]=useState('');
  const [password, setPassword] = useState('');
  const [brandInfo, setBrandInfo] = useState<{ institutionName?: string; primaryColor?: string }>({});
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<'HOME' | 'ATTENDANCE' | 'MARKS' | 'FEES' | 'CRM'>('HOME');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [qrInput, setQrInput] = useState('');
  const [sessionIdInput, setSessionIdInput] = useState('');
  const [absentIds, setAbsentIds] = useState<Set<string>>(new Set());

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [sessions, setSessions] = useState<AttendanceSessionRow[]>([]);
  const [attSummary, setAttSummary] = useState<AttendanceSummary | null>(null);
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [children, setChildren] = useState<StudentRow[]>([]);
  const [funnel, setFunnel] = useState<MarketingFunnelSummary | null>(null);
  const [leads, setLeads] = useState<LeadQueueItem[]>([]);

  async function apiRequest<T>(path: string, method = 'GET', body?: unknown, retried = false, child?:string, signal?:AbortSignal): Promise<T> {
    if (!API_BASE) throw Error('Campus API is not configured. Contact IT.');
    const token = await getAccessToken();
    const res = await fetch(`${API_BASE}${path}`, {
      method,signal,credentials:'omit',
      headers: {
        ...(body instanceof FormData?{}:{'Content-Type':'application/json'}),
        'x-client-type': 'mobile',
        ...(child ? {'x-campus-subject':child}:{}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body instanceof FormData?body:body ? JSON.stringify(body) : undefined,
    });

    if(signal && res.status===403)throw new Error('Restricted');
    if (res.status === 401 && !retried && !signal?.aborted) {
      const refreshToken = await getRefreshToken();
      if (refreshToken) {
        const refRes = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',signal,credentials:'omit',
          headers: { 'Content-Type': 'application/json', 'x-client-type': 'mobile' },
          body: JSON.stringify({ refreshToken }),
        });
        if (refRes.ok) {
          const refData = (await refRes.json()) as { accessToken?: string; refreshToken?: string };
          if (refData.accessToken && !signal?.aborted && token===await getAccessToken()) {
            await saveTokens(refData.accessToken, refData.refreshToken || refreshToken);
            return apiRequest<T>(path, method, body, true,child,signal);
          }
        }
      }
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || `API Error (${res.status})`);
    }
    return (await res.json()) as T;
  }

  const [revision,revise]=useState(0);
  useEffect(() => {
    if (!user) return;
    setStatusMsg('');
    let live=true;
    const setIfLive=<T,>(fn:(v:T)=>void)=>(v:T)=>{if(live)fn(v)};
    if (FACULTY_STAFF_ROLES.includes(user.role)||[Role.EXAM_CELL_STAFF,Role.EXAM_CONTROLLER].includes(user.role)) {
      if(FACULTY_STAFF_ROLES.includes(user.role)){
      void apiRequest<StudentRow[]>('/college/students').then(setIfLive(setStudents)).catch(() => {});
      void apiRequest<AttendanceSessionRow[]>('/attendance/sessions')
        .then((list) => {
          if(!live)return;
          setSessions(list);
          if (list[0]) setSessionIdInput(list[0].id);
        })
        .catch(() => {});
      }
      void apiRequest<Array<{ id: string; name: string; marks?: MarkRow[] }>>('/marks/assessments')
        .then((list) => {
          if(!live)return;
          const flat: MarkRow[] = [];
          for (const a of list) {
            for (const m of a.marks ?? []) {
              flat.push({ ...m, assessmentName: a.name });
            }
          }
          setMarks(flat);
        })
        .catch(() => {});
    } else if (user.role === Role.DIGITAL_MARKETING) {
      void apiRequest<MarketingFunnelSummary>('/marketing/reports/funnel').then(setIfLive(setFunnel)).catch(() => {});
    } else if (user.role === Role.ADMISSION_COUNSELLOR) {
      void apiRequest<{ allAssigned: LeadQueueItem[] }>('/crm/counsellor/queue')
        .then((q) => live&&setLeads(q.allAssigned ?? []))
        .catch(() => {});
    } else if (user.role === Role.ADMISSION_OFFICER) {
      void apiRequest<LeadQueueItem[]>('/crm/enquiries').then(setIfLive(setLeads)).catch(() => {});
    } else if (user.role === Role.PARENT) {
      void apiRequest<StudentRow[]>('/college/parent/children').then(setIfLive(setChildren)).catch(() => {});
      void apiRequest<MarkRow[]>('/marks/student/me').then(setIfLive(setMarks)).catch(() => {});
      void apiRequest<InvoiceRow[]>('/services/invoices').then(setIfLive(setInvoices)).catch(() => {});
    } else if(user.role===Role.STUDENT) {
      void apiRequest<AttendanceSummary>('/attendance/summary/me').then(setIfLive(setAttSummary)).catch(() => {});
      void apiRequest<MarkRow[]>('/marks/student/me').then(setIfLive(setMarks)).catch(() => {});
      void apiRequest<InvoiceRow[]>('/services/invoices').then(setIfLive(setInvoices)).catch(() => {});
    }
    return ()=>{live=false};
  }, [user,revision]);

  function clearWorkspaceState() {
    setStudents([]);
    setSessions([]);
    setSessionIdInput('');
    setAbsentIds(new Set());
    setMarks([]);
    setInvoices([]);
    setChildren([]);
    setAttSummary(null);
    setFunnel(null);
    setLeads([]);
    setActiveTab('HOME');
  }

  async function handleSwitchRole(targetRole: Role) {
    if (!user || targetRole === user.role) return;
    setStatusMsg('Switching workspace...');
    try {
      const data = await apiRequest<{ user: AuthUser; accessToken?: string; refreshToken?:string }>('/auth/switch-role', 'POST', { targetRole });
      if (!data.accessToken||!data.refreshToken) throw Error('Update the campus API to switch mobile workspaces.');
      await saveTokens(data.accessToken,data.refreshToken);
      clearWorkspaceState();
      setUser(data.user);
      setStatusMsg('');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to switch role');
    }
  }

  async function handleSignIn() {
    if (!API_BASE) return setStatusMsg('Campus API is not configured. Contact IT.');
    setStatusMsg('Signing in securely...');
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',credentials:'omit',
        headers: { 'Content-Type': 'application/json', 'x-client-type': 'mobile' },
        body: JSON.stringify({ institutionCode, email, password,totpCode:totpCode.trim()||undefined }),
      });
      if (!res.ok) throw new Error('Invalid campus credentials');
      const data = (await res.json()) as { user: AuthUser; accessToken?: string; refreshToken?: string };
      await saveTokens(data.accessToken || '', data.refreshToken || '');
      setPassword('');setTotpCode('');
      setUser(data.user);
      setStatusMsg('');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to reach campus server');
    }
  }

  async function handleSignOut() {
    try {
      await apiRequest('/auth/logout', 'POST');
    } catch {
      // Proceed with local cleanup even if offline
    }
    await clearTokens();
    setUser(null);
    setEmail('');
    setPassword('');
    clearWorkspaceState();
    setStatusMsg('Signed out');
  }

  useEffect(() => {
    const code = institutionCode.trim().toUpperCase();
    if (!API_BASE || !/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(code)) return;
    fetch(`${API_BASE}/public/branding/${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (b?.institutionName) setBrandInfo({ institutionName: b.institutionName, primaryColor: b.primaryColor });
      })
      .catch(() => {});
  }, [institutionCode]);

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.loginBox}>
          <View style={[styles.brandBanner, brandInfo.primaryColor ? { backgroundColor: brandInfo.primaryColor } : null]}>
            <Text style={styles.brandTitle}>{brandInfo.institutionName || 'Campusone'}</Text>
            <Text style={styles.brandSub}>
              {brandInfo.institutionName ? `Campus Code: ${institutionCode.toUpperCase()} • Powered by Campusone` : institutionCode}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>Sign in</Text>
            <Text style={styles.label}>College code</Text>
            <TextInput style={styles.input} value={institutionCode} onChangeText={setInstitutionCode} />

            <Text style={styles.label}>College email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="student@prathyusha.edu"
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Password"
            />

            <Text style={styles.label}>Authenticator code (if enabled)</Text>
            <TextInput style={styles.input} value={totpCode} onChangeText={setTotpCode} keyboardType="number-pad" maxLength={6} secureTextEntry />
            {statusMsg ? <Text style={styles.errorText}>{statusMsg}</Text> : null}

            <TouchableOpacity style={[styles.primaryBtn, brandInfo.primaryColor ? { backgroundColor: brandInfo.primaryColor } : null]} onPress={() => void handleSignIn()}>
              <Text style={styles.primaryBtnText}>Sign in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const ops={user,api:apiRequest,role:user.role,refresh:()=>revise(x=>x+1)};
  const examStaff=[Role.EXAM_CELL_STAFF,Role.EXAM_CONTROLLER].includes(user.role);
  const isFacultyLike = FACULTY_STAFF_ROLES.includes(user.role);
  const isGrowthOrAdmission = [Role.DIGITAL_MARKETING, Role.ADMISSION_COUNSELLOR, Role.ADMISSION_OFFICER].includes(user.role);
  const visibleTabs: Array<'HOME' | 'ATTENDANCE' | 'MARKS' | 'FEES' | 'CRM'> = isGrowthOrAdmission
    ? ['HOME', 'CRM']
    : examStaff?['HOME','MARKS']:['HOME', 'ATTENDANCE', 'MARKS', 'FEES'];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{user.fullName}</Text>
          <Text style={styles.headerSub}>{ROLE_DISPLAY_NAMES[user.role]}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={() => void handleSignOut()}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {user.availableRoles && user.availableRoles.length > 1 && (
        <View style={[styles.rosterRow, { marginHorizontal: 16, marginTop: 10, backgroundColor: '#FFFFFF' }]}>
          <Text style={styles.meta}>Switch role:</Text>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {user.availableRoles.map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => void handleSwitchRole(r)}
                style={[
                  styles.logoutBtn,
                  { borderColor: user.role === r ? '#981A1E' : '#CBD5E1', backgroundColor: user.role === r ? '#FEF2F2' : '#FFFFFF' },
                ]}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: user.role === r ? '#981A1E' : '#334155' }}>
                  {ROLE_DISPLAY_NAMES[r]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <ScrollView key={[user.institutionId, user.id, user.role].join(':')} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        {activeTab==='HOME'&&<Directory {...ops}/>}
        {activeTab==='HOME'&&<Requests {...ops} userId={user.id}/>}
        {activeTab==='HOME'&&<AcademicsMobile {...ops}/>}
        {activeTab==='HOME'&&<ServiceAccessMobile {...ops}/>}
        {activeTab==='MARKS'&&[Role.FACULTY,Role.EXAM_CELL_STAFF,Role.EXAM_CONTROLLER].includes(user.role)&&<NativeMarks {...ops}/>}
        {activeTab==='CRM'&&isGrowthOrAdmission&&<Growth {...ops}/>}
        {activeTab === 'HOME' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Today</Text>
            <Text style={styles.meta}>Regulation: Anna University / PEC Autonomous R2024 V2.0</Text>
            {user.role === Role.DIGITAL_MARKETING && funnel && (
              <View style={{ gap: 6, marginTop: 6 }}>
                <Text style={styles.meta}>
                  Campaigns: {funnel?.totals.totalCampaigns ?? 0} • Spend: ₹{Math.round((funnel?.totals.totalSpendPaise ?? 0) / 100)}
                </Text>
                <Text style={styles.meta}>
                  Conversion rate: {funnel?.totals.overallConversionRate ?? '0.0%'}
                </Text>
              </View>
            )}
            {(user.role === Role.ADMISSION_COUNSELLOR || user.role === Role.ADMISSION_OFFICER) && (
              <Text style={styles.meta}>
                {user.role === Role.ADMISSION_COUNSELLOR ? 'My Assigned Leads' : 'Pipeline Enquiries'}: {leads.length}
              </Text>
            )}
            {user.role === Role.PARENT && (
              <View style={{ gap: 4, marginTop: 4 }}>
                <Text style={styles.label}>Linked students ({children.length})</Text>
                {children.length === 0 ? (
                  <Text style={styles.meta}>No student linked yet. Contact the college office.</Text>
                ) : (
                  children.map((c) => (
                    <Text key={c.id} style={styles.rosterText}>
                      {c.fullName} ({c.registerNumber})
                    </Text>
                  ))
                )}
              </View>
            )}
            {!isFacultyLike && !isGrowthOrAdmission && user.role !== Role.PARENT && attSummary && (
              <Text style={styles.meta}>
                Attendance: {attSummary.percentage}% ({attSummary.present}/{attSummary.total} classes) • Band {attSummary.attendanceCode || 'H'}
              </Text>
            )}
            {isFacultyLike && (
              <Text style={styles.meta}>
                Students: {students.length} • Active Sessions: {sessions.length}
              </Text>
            )}
            <View style={styles.rowBtns}>
              {isGrowthOrAdmission ? (
                <TouchableOpacity style={styles.secondaryBtn} onPress={() => setActiveTab('CRM')}>
                  <Text style={styles.secondaryBtnText}>
                    {user.role === Role.DIGITAL_MARKETING ? 'Campaign Funnel' : 'My Lead Queue'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity style={styles.secondaryBtn} onPress={() => setActiveTab('ATTENDANCE')}>
                    <Text style={styles.secondaryBtnText}>Attendance / QR</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.secondaryBtn} onPress={() => setActiveTab('MARKS')}>
                    <Text style={styles.secondaryBtnText}>Marks / Results</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}

        {activeTab === 'CRM' && (
          <View style={styles.card}>
            <Text style={styles.heading}>
              {user.role === Role.DIGITAL_MARKETING ? 'Aggregate Campaign Funnel (No PII)' : 'Assigned Admissions Queue'}
            </Text>
            {user.role === Role.DIGITAL_MARKETING ? !funnel ? <Text>Funnel unavailable</Text> : (
              <Text style={styles.meta}>
                Spend: ₹{Math.round((funnel?.totals.totalSpendPaise ?? 0) / 100)} • Leads: {funnel?.totals.totalLeads ?? 0} • Conversion: {funnel?.totals.overallConversionRate ?? 'UNAVAILABLE'}
              </Text>
            ) : leads.length === 0 ? (
              <Text style={styles.meta}>No leads assigned to your queue.</Text>
            ) : (
              leads.map((lead) => (
                <View key={lead.id} style={styles.rosterRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rosterText}>{lead.applicantName}</Text>
                    <Text style={styles.meta}>
                      {lead.courseInterest} • {lead.stage} {lead.handoffStatus ? `(${lead.handoffStatus})` : ''}
                    </Text>
                  </View>
                  {user.role === Role.ADMISSION_COUNSELLOR && !lead.contactOptOut && (
                    <TouchableOpacity
                      style={styles.logoutBtn}
                      onPress={() => {
                        void apiRequest(`/crm/enquiries/${lead.id}/activities`, 'POST', {
                          activityType: 'CALL',
                          summary: 'Mobile follow-up call logged',
                        })
                          .then(() => setStatusMsg(`Logged call for ${lead.applicantName}`))
                          .catch((err) => setStatusMsg(err instanceof Error ? err.message : 'Unable to log call'));
                      }}
                    >
                      <Text style={{ color: '#981A1E', fontSize: 11, fontWeight: '700' }}>Log Call</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'ATTENDANCE' && (
          <View style={styles.card}>
            <Text style={styles.heading}>
              {isFacultyLike ? 'Live Class Roll Call (Tap Absentees)' : 'QR Check-In & Attendance'}
            </Text>
            {isFacultyLike ? (
              <View style={{ gap: 8, marginTop: 8 }}>
                {students.length === 0 ? (
                  <Text style={styles.meta}>No students found for this class.</Text>
                ) : (
                  students.map((s) => {
                    const isAbsent = absentIds.has(s.id);
                    return (
                      <TouchableOpacity
                        key={s.id}
                        style={[styles.rosterRow, isAbsent ? styles.rosterAbsent : styles.rosterPresent]}
                        onPress={() => {
                          const next = new Set(absentIds);
                          if (isAbsent) next.delete(s.id);
                          else next.add(s.id);
                          setAbsentIds(next);
                        }}
                      >
                        <Text style={styles.rosterText}>{s.registerNumber} • {s.fullName}</Text>
                        <Text style={styles.badgeText}>{isAbsent ? 'ABSENT' : 'PRESENT'}</Text>
                      </TouchableOpacity>
                    );
                  })
                )}
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    const targetSession = sessionIdInput || sessions[0]?.id;
                    if (!targetSession) {
                      setStatusMsg('No active attendance session found for bulk mark.');
                      return;
                    }
                    void apiRequest(`/attendance/sessions/${targetSession}/mark-bulk`, 'POST', {
                      absentStudentIds: Array.from(absentIds),
                    })
                      .then(() =>
                        setStatusMsg(
                          `Saved live roll call: ${students.length - absentIds.size} present, ${absentIds.size} absent`,
                        ),
                      )
                      .catch((e) => setStatusMsg(e instanceof Error ? e.message : 'Roll call save failed'));
                  }}
                >
                  <Text style={styles.primaryBtnText}>Save attendance</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 8 }}>
                <TextInput
                  style={styles.input}
                  value={sessionIdInput}
                  onChangeText={setSessionIdInput}
                  placeholder="Session ID"
                />
                <TextInput
                  style={styles.input}
                  value={qrInput}
                  onChangeText={setQrInput}
                  placeholder="Enter rotating QR session token"
                />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() =>
                    void apiRequest('/attendance/qr/scan', 'POST', {
                      sessionId: sessionIdInput || 'active-session',
                      qrToken: qrInput,
                    })
                      .then(() => setStatusMsg('Attendance marked Present via rotating QR'))
                      .catch((e) => setStatusMsg(e instanceof Error ? e.message : 'Scan rejected'))
                  }
                >
                  <Text style={styles.primaryBtnText}>Check QR code</Text>
                </TouchableOpacity>
              </View>
            )}
            {statusMsg ? <Text style={styles.infoText}>{statusMsg}</Text> : null}
          </View>
        )}

        {activeTab === 'MARKS' && (
          <View style={styles.card}>
            <Text style={styles.heading}>
              {isFacultyLike||examStaff ? 'Assessment marks' : 'Published Marks & Grades'}
            </Text>
            <Text style={styles.meta}>
              R2024 pass marks: 45% in the final exam and 50% overall. Students and parents see published marks only.
            </Text>
            {marks.length === 0 ? (
              <Text style={styles.meta}>No marks available for this workspace.</Text>
            ) : (
              marks.map((m) => (
                <View key={m.id} style={styles.rosterRow}>
                  <Text style={styles.rosterText}>{m.assessmentName || m.assessment?.name || 'Assessment'}</Text>
                  <Text style={styles.badgeText}>{m.score} ({m.grade || m.state})</Text>
                  <MarkDecision {...ops} mark={m}/>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'FEES' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Fees and receipts</Text>
            {invoices.length === 0 ? (
              <Text style={styles.meta}>No invoices to show.</Text>
            ) : (
              invoices.map((inv) => (
                <View key={inv.id} style={styles.rosterRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rosterText}>{inv.title}</Text>
                    <Text style={styles.badgeText}>
                      ₹{Math.round(inv.amountPaise / 100)} • {inv.status}
                    </Text>
                  </View>
                  {inv.status !== 'PAID' &&
                    [Role.ACCOUNTS_STAFF, Role.ACCOUNTS_MANAGER, Role.INSTITUTION_SUPER_ADMIN].includes(user.role) && (
                      <TouchableOpacity
                        style={styles.logoutBtn}
                        onPress={() =>
                          void apiRequest(`/services/invoices/${inv.id}/pay-counter`, 'POST', { mode: 'CASH' })
                            .then(() => {
                              setStatusMsg('Counter payment recorded');
                              revise((x) => x + 1);
                            })
                            .catch((e) => setStatusMsg(e instanceof Error ? e.message : 'Payment failed'))
                        }
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#981A1E' }}>Record Pay</Text>
                      </TouchableOpacity>
                    )}
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      <CampChamp key={[user.institutionId,user.id,user.role].join(':')} user={user}
        request={(path,child,signal)=>apiRequest(path,'GET',undefined,false,child,signal)} />
      <View style={styles.bottomNav}>
        {visibleTabs.map((tab) => (
          <TouchableOpacity key={tab} style={styles.navItem} onPress={() => setActiveTab(tab)}>
            <Text style={[styles.navText, activeTab === tab && styles.navTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  loginBox: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 16 },
  brandBanner: { backgroundColor: '#981A1E', borderRadius: 12, padding: 20 },
  brandTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  brandSub: { color: '#FDE8E8', fontSize: 12, marginTop: 4 },
  header: { backgroundColor: '#110C2D', padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  headerSub: { color: '#CBD5E1', fontSize: 12, marginTop: 2 },
  logoutBtn: { borderColor: '#FFFFFF', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  logoutText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  body: { padding: 16, gap: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 },
  heading: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  label: { fontSize: 12, fontWeight: '600', color: '#475569', marginTop: 6 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 12, fontSize: 16, backgroundColor: '#F8FAFC' },
  primaryBtn: { backgroundColor: '#981A1E', borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondaryBtn: { backgroundColor: '#110C2D', borderRadius: 8, padding: 12, flex: 1, alignItems: 'center' },
  secondaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  meta: { fontSize: 13, color: '#475569', lineHeight: 19 },
  errorText: { color: '#B91C1C', fontSize: 13, fontWeight: '600' },
  infoText: { color: '#15803D', fontSize: 13, fontWeight: '600', marginTop: 8 },
  rosterRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  rosterPresent: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  rosterAbsent: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  rosterText: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  bottomNav: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  navItem: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  navText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  navTextActive: { color: '#981A1E' },
});
