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

declare const process: { env?: Record<string, string | undefined> } | undefined;
const API_BASE = (typeof process !== 'undefined' && process?.env?.EXPO_PUBLIC_API_URL) || 'http://10.0.2.2:3001/api/v1';

interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  institutionName?: string;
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
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<'HOME' | 'ATTENDANCE' | 'MARKS' | 'FEES'>('HOME');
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

  async function apiRequest<T>(path: string, method = 'GET', body?: unknown, retried = false): Promise<T> {
    const token = await getAccessToken();
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-client-type': 'mobile',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (res.status === 401 && !retried) {
      const refreshToken = await getRefreshToken();
      if (refreshToken) {
        const refRes = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-client-type': 'mobile' },
          body: JSON.stringify({ refreshToken }),
        });
        if (refRes.ok) {
          const refData = (await refRes.json()) as { accessToken?: string; refreshToken?: string };
          if (refData.accessToken) {
            await saveTokens(refData.accessToken, refData.refreshToken || refreshToken);
            return apiRequest<T>(path, method, body, true);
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

  useEffect(() => {
    if (!user) return;
    setStatusMsg('');
    if (FACULTY_STAFF_ROLES.includes(user.role)) {
      void apiRequest<StudentRow[]>('/college/students').then(setStudents).catch(() => {});
      void apiRequest<AttendanceSessionRow[]>('/attendance/sessions')
        .then((list) => {
          setSessions(list);
          if (list[0]) setSessionIdInput(list[0].id);
        })
        .catch(() => {});
      void apiRequest<Array<{ id: string; name: string; marks?: MarkRow[] }>>('/marks/assessments')
        .then((list) => {
          const flat: MarkRow[] = [];
          for (const a of list) {
            for (const m of a.marks ?? []) {
              flat.push({ ...m, assessmentName: a.name });
            }
          }
          setMarks(flat);
        })
        .catch(() => {});
    } else if (user.role === Role.PARENT) {
      void apiRequest<StudentRow[]>('/college/parent/children').then(setChildren).catch(() => {});
      void apiRequest<MarkRow[]>('/marks/student/me').then(setMarks).catch(() => {});
      void apiRequest<InvoiceRow[]>('/services/invoices').then(setInvoices).catch(() => {});
    } else {
      void apiRequest<AttendanceSummary>('/attendance/summary/me').then(setAttSummary).catch(() => {});
      void apiRequest<MarkRow[]>('/marks/student/me').then(setMarks).catch(() => {});
      void apiRequest<InvoiceRow[]>('/services/invoices').then(setInvoices).catch(() => {});
    }
  }, [user]);

  async function handleSignIn() {
    setStatusMsg('Signing in securely...');
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-client-type': 'mobile' },
        body: JSON.stringify({ institutionCode, email, password }),
      });
      if (!res.ok) throw new Error('Invalid campus credentials');
      const data = (await res.json()) as { user: AuthUser; accessToken?: string; refreshToken?: string };
      await saveTokens(data.accessToken || '', data.refreshToken || '');
      setUser(data.user);
      setStatusMsg('');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to reach campus server');
    }
  }

  async function handleSignOut() {
    await clearTokens();
    setUser(null);
    setEmail('');
    setPassword('');
    setStudents([]);
    setMarks([]);
    setInvoices([]);
    setChildren([]);
    setAttSummary(null);
    setStatusMsg('Signed out');
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.loginBox}>
          <View style={styles.brandBanner}>
            <Text style={styles.brandTitle}>CAMPUSONE MOBILE</Text>
            <Text style={styles.brandSub}>Prathyusha Engineering College (Autonomous)</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>Campus Sign In</Text>
            <Text style={styles.label}>Institution Code</Text>
            <TextInput style={styles.input} value={institutionCode} onChangeText={setInstitutionCode} />

            <Text style={styles.label}>Campus Email</Text>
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

            {statusMsg ? <Text style={styles.errorText}>{statusMsg}</Text> : null}

            <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSignIn()}>
              <Text style={styles.primaryBtnText}>Sign In Securely</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const isFacultyLike = FACULTY_STAFF_ROLES.includes(user.role);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{user.fullName}</Text>
          <Text style={styles.headerSub}>{ROLE_DISPLAY_NAMES[user.role]} • Live Secure API</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={() => void handleSignOut()}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {activeTab === 'HOME' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Today on Campus (R2024)</Text>
            <Text style={styles.meta}>Regulation: Anna University / PEC Autonomous R2024 V2.0</Text>
            {user.role === Role.PARENT && (
              <View style={{ gap: 4, marginTop: 4 }}>
                <Text style={styles.label}>Verified Linked Children ({children.length})</Text>
                {children.length === 0 ? (
                  <Text style={styles.meta}>No verified student link assigned.</Text>
                ) : (
                  children.map((c) => (
                    <Text key={c.id} style={styles.rosterText}>
                      {c.fullName} ({c.registerNumber})
                    </Text>
                  ))
                )}
              </View>
            )}
            {!isFacultyLike && user.role !== Role.PARENT && attSummary && (
              <Text style={styles.meta}>
                Attendance: {attSummary.percentage}% ({attSummary.present}/{attSummary.total} classes) • Band {attSummary.attendanceCode || 'H'}
              </Text>
            )}
            {isFacultyLike && (
              <Text style={styles.meta}>
                Scoped Students Loaded: {students.length} • Active Sessions: {sessions.length}
              </Text>
            )}
            <View style={styles.rowBtns}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setActiveTab('ATTENDANCE')}>
                <Text style={styles.secondaryBtnText}>Attendance / QR</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setActiveTab('MARKS')}>
                <Text style={styles.secondaryBtnText}>Marks / Results</Text>
              </TouchableOpacity>
            </View>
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
                  <Text style={styles.meta}>No students found in your assigned section/department scope.</Text>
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
                  <Text style={styles.primaryBtnText}>Save Live Attendance Roster</Text>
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
                  <Text style={styles.primaryBtnText}>Verify Rotating QR</Text>
                </TouchableOpacity>
              </View>
            )}
            {statusMsg ? <Text style={styles.infoText}>{statusMsg}</Text> : null}
          </View>
        )}

        {activeTab === 'MARKS' && (
          <View style={styles.card}>
            <Text style={styles.heading}>
              {isFacultyLike ? 'Subject Assessments & Marks Status' : 'Published Marks & Grades'}
            </Text>
            <Text style={styles.meta}>
              Under R2024: Passing requires &gt;=45% ESE AND &gt;=50% Total. Unapproved or draft marks remain hidden from students and parents.
            </Text>
            {marks.length === 0 ? (
              <Text style={styles.meta}>No published marks available yet.</Text>
            ) : (
              marks.map((m) => (
                <View key={m.id} style={styles.rosterRow}>
                  <Text style={styles.rosterText}>{m.assessmentName || m.assessment?.name || 'Assessment'}</Text>
                  <Text style={styles.badgeText}>{m.score} ({m.grade || m.state})</Text>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'FEES' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Campus Counter Fees & Receipts</Text>
            {invoices.length === 0 ? (
              <Text style={styles.meta}>No fee invoices visible for your role/scope.</Text>
            ) : (
              invoices.map((inv) => (
                <View key={inv.id} style={styles.rosterRow}>
                  <Text style={styles.rosterText}>{inv.title}</Text>
                  <Text style={styles.badgeText}>
                    ₹{Math.round(inv.amountPaise / 100)} • {inv.status}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomNav}>
        {(['HOME', 'ATTENDANCE', 'MARKS', 'FEES'] as const).map((tab) => (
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
