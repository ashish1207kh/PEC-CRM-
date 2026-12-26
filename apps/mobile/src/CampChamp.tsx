import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CATALOG_MODULES, Role, evaluateBaselineCatalogDecision } from '@campusone/shared-types';
import { matchModule } from './match';
import { intent, labels, topicsFor, Topic } from './intents';
type Viewer = { role: Role; id: string; institutionId: string };
type Reply = {
  source: string;
  role: Role;
  sub: string;
  institutionId: string;
  text: string;
  choices?: { id: string; name: string }[];
};
type Turn = { q: string; text: string; key?: string; choices?: Reply['choices'] };
type Props = {
  user: Viewer;
  request: (path: string, child: string | undefined, signal: AbortSignal) => Promise<Reply>;
};
export function CampChamp({ user, request }: Props) {
  const [open, show] = useState(false),
    [draft, write] = useState(''),
    [busy, wait] = useState(false),
    [list, browse] = useState(false),
    [turns, set] = useState<Turn[]>([]);
  const pending = useRef<AbortController | null>(null),
    feed = useRef<ScrollView>(null);
  const keys = topicsFor(user.role);
  const summary: Topic[] =
    user.role === Role.STUDENT ? ['attendance', 'marks', 'fees'] : keys.slice(0, 3);
  const available = CATALOG_MODULES.filter(
    (m) => evaluateBaselineCatalogDecision(user.role, m.code, 'View').allowed,
  );
  function close() {
    pending.current?.abort();
    pending.current = null;
    show(false);
    browse(false);
    wait(false);
    write('');
    set([]);
  }
  useEffect(() => {
    const watcher = AppState.addEventListener('change', (state) => {
      if (state !== 'active') close();
    });
    return () => {
      watcher.remove();
      pending.current?.abort();
      pending.current = null;
    };
  }, []);
  useEffect(() => {
    if (open) {
      const t = setTimeout(close, 120000);
      return () => clearTimeout(t);
    }
  }, [open, turns, draft, list]);
  function add(t: Turn) {
    set((prev) => [...prev.slice(-9), t]);
  }
  async function ask(value: string, chosen?: string, child?: string) {
    const q = value.trim();
    if (!q || pending.current) return;
    browse(false);
    write('');
    if (/@|\d{5}|(?:password|code|otp|token)\s*(?:is|=|:)\s*\S+/i.test(q)) {
      add({
        q: 'Private details hidden',
        text: 'Please leave out personal details and passwords.',
      });
      return;
    }
    if (!chosen && /\b(yesterday|tomorrow|last month|last week|last semester)\b/i.test(q)) {
      add({ q, text: 'I can check current summaries only.' });
      return;
    }
    const m = matchModule(q);
    const tasks: string[] = chosen
      ? [chosen]
      : m
        ? [/^(access |permissions? )/i.test(q) ? 'access-' + m.code : 'module-' + m.code]
        : /^(my )?summary$/i.test(q)
          ? summary
          : intent(q);
    if (!tasks.length || tasks.length > 5) {
      add({ q, text: 'Choose a module or ask about up to five topics, like “My summary”.' });
      return;
    }
    const c = new AbortController();
    pending.current = c;
    wait(true);
    const timer = setTimeout(() => c.abort(), 20000);
    try {
      for (const key of tasks) {
        if (pending.current !== c || c.signal.aborted) break;
        const title = tasks.length > 1 ? labels[key as Topic] : q;
        if (!key.includes('-') && !keys.includes(key as Topic)) {
          add({ q: title, text: 'Unavailable in this workspace.' });
          continue;
        }
        try {
          const a = await request('/campchamp/' + encodeURIComponent(key), child, c.signal);
          if (pending.current !== c || c.signal.aborted) break;
          if (
            !a ||
            a.source !== 'campchamp-v1' ||
            a.role !== user.role ||
            !user.id ||
            a.sub !== user.id ||
            !user.institutionId ||
            a.institutionId !== user.institutionId ||
            !a.text
          )
            throw Error();
          add({ q: title, text: a.text, key, choices: a.choices });
        } catch (e) {
          if (pending.current === c && !c.signal.aborted)
            add({
              q: title,
              text:
                e instanceof Error && e.message === 'Restricted'
                  ? 'Unavailable in this workspace.'
                  : 'Could not load this answer. Check your connection or sign in again.',
            });
        }
      }
    } finally {
      clearTimeout(timer);
      if (pending.current === c) {
        if (c.signal.aborted) add({ q, text: 'Taking too long. Try again.' });
        pending.current = null;
        wait(false);
      }
    }
  }
  function chip(title: string, fn: () => void, id = title) {
    return (
      <Pressable key={id} accessibilityRole="button" disabled={busy} onPress={fn} style={s.chip}>
        <Text style={s.link}>{title}</Text>
      </Pressable>
    );
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open CampChamp"
        onPress={() => show(true)}
        style={s.launch}
      >
        <Text style={s.white}>CampChamp</Text>
      </Pressable>
      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={close}
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={s.page}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>CampChamp</Text>
                <Text style={s.muted}>{user.role.replace(/_/g, ' ')}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={close} style={s.chip}>
                <Text style={s.link}>Close</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingHorizontal: 12 }}
              keyboardShouldPersistTaps="handled"
            >
              {chip(list ? 'Back' : 'Modules', () => {
                browse(!list);
                write('');
              })}
              {chip('My summary', () => void ask('My summary'))}
              {keys.map((k) => chip(labels[k], () => void ask(labels[k], k), k))}
            </ScrollView>
            {list ? (
              <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
                {available
                  .filter((m) =>
                    (m.code + ' ' + m.name).toLowerCase().includes(draft.trim().toLowerCase()),
                  )
                  .map((m) =>
                    chip(m.code + ' · ' + m.name, () => void ask(m.name, 'module-' + m.code)),
                  )}
              </ScrollView>
            ) : (
              <ScrollView
                ref={feed}
                onContentSizeChange={() => feed.current?.scrollToEnd({ animated: true })}
                contentContainerStyle={s.body}
                keyboardShouldPersistTaps="handled"
              >
                {!turns.length && (
                  <Text style={s.muted}>
                    Ask a question or pick a module. Answers clear when you leave.
                  </Text>
                )}
                {turns.map((t, i) => (
                  <View key={i} style={s.card}>
                    <Text style={s.link}>{t.q}</Text>
                    <Text accessibilityLiveRegion="polite" style={s.answer}>
                      {t.text}
                    </Text>
                    {t.choices?.map((ch) =>
                      chip(ch.name, () => void ask(t.q, t.key, ch.id), ch.id),
                    )}
                  </View>
                ))}
                {busy && <ActivityIndicator accessibilityLabel="Loading answer" color="#981A1E" />}
              </ScrollView>
            )}
            <View style={s.row}>
              <TextInput
                accessibilityLabel={list ? 'Find a module' : 'Ask CampChamp'}
                style={s.input}
                value={draft}
                onChangeText={write}
                editable={!busy}
                placeholder={list ? 'Find a module' : 'Ask CampChamp'}
                placeholderTextColor="#475569"
                maxLength={220}
                returnKeyType="send"
                onSubmitEditing={() => {
                  if (!list) void ask(draft);
                }}
              />
              {!list && chip('Send', () => void ask(draft))}
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
const s = StyleSheet.create({
  launch: {
    alignSelf: 'flex-end',
    marginHorizontal: 16,
    marginVertical: 5,
    borderRadius: 24,
    paddingHorizontal: 17,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: '#981A1E',
  },
  white: { color: 'white', fontWeight: '700' },
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 6 },
  title: { color: '#110C2D', fontSize: 22, fontWeight: '700' },
  muted: { color: '#475569', fontSize: 14 },
  body: { padding: 12, gap: 8 },
  chip: {
    borderRadius: 16,
    backgroundColor: '#FCEBEC',
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    marginRight: 5,
  },
  link: { color: '#89161B', fontWeight: '600', fontSize: 15 },
  card: { padding: 16, borderRadius: 16, backgroundColor: 'white', gap: 8 },
  answer: { fontSize: 16, lineHeight: 24, color: '#0F172A' },
  input: {
    flex: 1,
    minHeight: 46,
    backgroundColor: 'white',
    borderColor: '#94A3B8',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    color: '#0F172A',
    fontSize: 16,
  },
});
