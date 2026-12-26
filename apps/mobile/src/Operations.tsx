import React, { useState, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Picker from "expo-image-picker";
import {
  Role,
  CATALOG_MODULES,
  evaluateBaselineCatalogDecision,
} from "@campusone/shared-types";
type Request = <T>(path: string, method?: string, body?: unknown) => Promise<T>;
type Props = { role: Role; api: Request; refresh: () => void };
type Option = { id: string; name: string };
function Btn({
  label,
  run,
  off = false,
}: {
  label: string;
  run: () => void;
  off?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      style={[s.btn, off && { opacity: 0.45 }]}
      onPress={run}
    >
      <Text style={s.bold}>{label}</Text>
    </Pressable>
  );
}
function Field({
  name,
  value,
  set,
  num = false,
}: {
  name: string;
  value: string;
  set: (v: string) => void;
  num?: boolean;
}) {
  return (
    <View>
      <Text style={s.label}>{name}</Text>
      <TextInput
        accessibilityLabel={name}
        style={s.input}
        value={value}
        onChangeText={set}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={num ? "decimal-pad" : "default"}
        maxLength={240}
      />
    </View>
  );
}
function Select({
  name,
  items,
  id,
  set,
}: {
  name: string;
  items: Option[];
  id: string;
  set: (id: string) => void;
}) {
  const [q, type] = useState(""),
    [show, toggle] = useState(false);
  const matches = items.filter((i) =>
    i.name.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <View style={s.stack}>
      <Btn
        label={
          name + " · " + (items.find((x) => x.id === id)?.name || "Choose")
        }
        run={() => toggle(!show)}
      />
      {show && (
        <>
          <Field name={"Find " + name} value={q} set={type} />
          <Text>{matches.length} matches · showing up to 15</Text>
          {matches.slice(0, 15).map((i) => (
            <Btn
              key={i.id}
              label={i.name}
              run={() => {
                set(i.id);
                type("");
                toggle(false);
              }}
            />
          ))}
        </>
      )}
    </View>
  );
}
function useJob() {
  const [busy, wait] = useState(false),
    [msg, say] = useState("");
  const lock = useRef(false);
  async function run(task: () => Promise<string>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    say("");
    try {
      say(await task());
    } catch (e) {
      let message =
        "Unable to finish. Check access or connection and refresh before retrying.";
      try {
        const detail = JSON.parse((e as Error).message);
        if (typeof detail.message === "string" && detail.statusCode < 500)
          message = detail.message.slice(0, 180);
      } catch {}
      say(message);
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  return {
    run,
    busy,
    status: (
      <View accessibilityLiveRegion="polite">
        {busy ? (
          <ActivityIndicator color="#981A1E" />
        ) : msg ? (
          <Text style={s.bold}>{msg}</Text>
        ) : null}
      </View>
    ),
  };
}
export function Directory({ api, role }: Props) {
  const [code, choose] = useState("");
  const modules = CATALOG_MODULES.filter(
    (m) => evaluateBaselineCatalogDecision(role, m.code, "View").allowed,
  ).map((m) => ({ id: m.code, name: m.code + " · " + m.name }));
  return (
    <View style={s.box}>
      <Text style={s.title}>My modules</Text>
      <Select name="Module" items={modules} id={code} set={choose} />
      <ModuleResult key={role + ":" + code} api={api} role={role} code={code} />
    </View>
  );
}
function ModuleResult({
  api,
  role,
  code,
}: Pick<Props, "api" | "role"> & { code: string }) {
  const { run, busy, status } = useJob();
  return (
    <View>
      <Btn
        label="Check live summary"
        off={busy || !code}
        run={() =>
          void run(async () => {
            const a = await api<{
              text: string;
              choices?: unknown[];
              role: string;
            }>("/campchamp/module-" + code);
            if (a.role !== role || (!a.choices?.length && !a.text?.trim()))
              throw Error();
            return a.choices?.length
              ? "Choose the student in CampChamp."
              : code + " · " + a.text;
          })
        }
      />
      {status}
    </View>
  );
}
type Row = { registerNumber: string; score: string; confidence: number };
type Scan = {
  upload: { id: string };
  extraction: {
    extractedJson: {
      predictions: {
        register_number: string;
        score: number;
        confidence: number;
      }[];
    };
  };
};
export function NativeMarks({ api, refresh }: Props) {
  const [tests, update] = useState<(Option & { maxMarks: number })[]>([]),
    [students, roster] = useState<Option[]>([]);
  const [aid, select] = useState(""),
    [sid, student] = useState(""),
    [score, enter] = useState(""),
    [image, preview] = useState<Picker.ImagePickerAsset>(),
    [scan, assign] = useState(""),
    [rows, edit] = useState<Row[]>([]),
    [verified, check] = useState(false);
  const { run, busy, status } = useJob();
  const assessment = tests.find((t) => t.id === aid);
  const reset = () => {
    preview(undefined);
    assign("");
    edit([]);
    check(false);
    enter("");
    student("");
  };
  const load = () =>
    run(async () => {
      update(await api("/marks/assessments"));
      const people = await api<
        { id: string; registerNumber: string; fullName: string }[]
      >("/college/students").catch(() => []);
      roster(
        people.map((p) => ({
          id: p.id,
          name: p.registerNumber + " · " + p.fullName,
        })),
      );
      return people.length
        ? ""
        : "Student roster unavailable for manual entry.";
    });
  useEffect(() => {
    void load();
  }, []);
  function pick(camera: boolean) {
    void run(async () => {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted)
        return "Camera access is off. Select a photo or enable camera access.";
      const options: Picker.ImagePickerOptions = {
        mediaTypes: ["images"],
        quality: 0.9,
        exif: false,
      };
      const result = camera
        ? await Picker.launchCameraAsync(options)
        : await Picker.launchImageLibraryAsync(options);
      if (result.canceled) return "";
      const a = result.assets[0];
      if ((a.fileSize || 0) > 5242880) return "Select an image under 5 MB.";
      reset();
      preview(a);
      return "Check all four rows are visible before scanning.";
    });
  }
  function extract() {
    if (!image) return;
    void run(async () => {
      const form = new FormData();
      form.append("file", {
        uri: image.uri,
        name: image.fileName || "sheet.jpg",
        type: image.mimeType || "image/jpeg",
      } as unknown as Blob);
      const data = await api<Scan>("/marks/ai-scans/" + aid, "POST", form);
      const source = data.extraction.extractedJson.predictions;
      if (!source.length) return "No entries detected. Retake the photo.";
      assign(data.upload.id);
      edit(
        source.map((p) => ({
          registerNumber: p.register_number,
          score: String(p.score),
          confidence: p.confidence,
        })),
      );
      return "Review every entry against the photo.";
    });
  }
  const valid = (v: string) =>
    /^\d+(\.\d+)?$/.test(v) && Number(v) <= (assessment?.maxMarks ?? -1);
  const ready =
    verified &&
    rows.length > 0 &&
    rows.every((r) => r.registerNumber.trim() && valid(r.score)) &&
    new Set(rows.map((r) => r.registerNumber.trim())).size === rows.length;
  function change(i: number, patch: Partial<Row>) {
    check(false);
    edit(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  }
  return (
    <View style={s.box}>
      <Text style={s.title}>Enter marks</Text>
      {!busy && (
        <Select
          name="Assessment"
          id={aid}
          items={tests}
          set={(v) => {
            reset();
            select(v);
          }}
        />
      )}
      {!tests.length && (
        <Btn label="Refresh assessments" run={() => void load()} off={busy} />
      )}
      {assessment && !busy && (
        <>
          <Text>Maximum {assessment.maxMarks} · Four-row boxed sheet</Text>
          {!image && (
            <>
              <Btn label="Take a photo" run={() => pick(true)} />
              <Btn label="Choose a photo" run={() => pick(false)} />
              <Text style={s.bold}>Manual entry</Text>
              <Select name="Student" items={students} set={student} id={sid} />
              <Field name="Mark" value={score} set={enter} num />
              <Btn
                label="Save manual draft"
                off={!sid || !valid(score)}
                run={() =>
                  void run(async () => {
                    await api("/marks/entry", "POST", {
                      assessmentId: aid,
                      studentId: sid,
                      score: Number(score),
                    });
                    reset();
                    refresh();
                    return "Draft saved for verification.";
                  })
                }
              />
            </>
          )}
          {image && (
            <>
              <Image
                source={{ uri: image.uri }}
                resizeMode="contain"
                style={{ height: 300, width: "100%" }}
                accessibilityLabel="Original marksheet"
              />
              <Btn label="Discard photo" run={reset} />
              {!scan ? (
                <Btn label="Read sheet" run={extract} />
              ) : (
                <>
                  {rows.map((r, i) => (
                    <View style={s.box} key={i}>
                      <Text>
                        Entry {i + 1} · {Math.round(100 * r.confidence)}%
                        confidence
                      </Text>
                      <Field
                        name="Register number"
                        value={r.registerNumber}
                        set={(registerNumber) => change(i, { registerNumber })}
                      />
                      <Field
                        name="Score"
                        value={r.score}
                        set={(score) => change(i, { score })}
                        num
                      />
                    </View>
                  ))}
                  <Btn
                    label={
                      verified
                        ? "✓ All entries checked"
                        : "I checked every number and mark"
                    }
                    run={() => check(!verified)}
                  />
                  <Btn
                    label="Approve and save drafts"
                    off={!ready}
                    run={() =>
                      void run(async () => {
                        await api(
                          "/marks/ai-scans/" + scan + "/approve",
                          "POST",
                          {
                            rows: rows.map((r) => ({
                              registerNumber: r.registerNumber.trim(),
                              score: Number(r.score),
                            })),
                          },
                        );
                        reset();
                        refresh();
                        return "Drafts saved. Publication requires separate approval.";
                      })
                    }
                  />
                </>
              )}
            </>
          )}
        </>
      )}
      {status}
    </View>
  );
}
type Lead = {
  id: string;
  applicantName: string;
  courseInterest: string;
  stage: string;
  counsellorId?: string;
  convertedStudent?: string;
  contactOptOut?: boolean;
  followUpAt?: string;
  handoffStatus?: string;
};
type Campaign = Option & {
  totalSpendPaise: number;
  code: string;
  sourceTag: string;
};
export function Growth({ role, api, refresh }: Props) {
  const marketing = role === Role.DIGITAL_MARKETING,
    officer = role === Role.ADMISSION_OFFICER;
  const [items, save] = useState<Campaign[]>([]),
    [queue, leads] = useState<Lead[]>([]),
    [staff, counsellors] = useState<Option[]>([]),
    [classes, sections] = useState<Option[]>([]);
  const [chosen, pick] = useState(""),
    [v, fields] = useState<Record<string, string>>({}),
    [secret, token] = useState(""),
    [mode, tab] = useState("list"),
    [loaded, done] = useState(false);
  const { run, busy, status } = useJob();
  const active = useRef(true);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      active.current = next === "active";
      if (!active.current) token("");
    });
    return () => {
      sub.remove();
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (secret) {
      const timer = setTimeout(() => token(""), 120000);
      return () => clearTimeout(timer);
    }
  }, [secret]);
  const put = (k: string, value: string) =>
    fields((p) => ({ ...p, [k]: value }));
  function field(k: string, name: string, num = false) {
    return (
      <Field
        key={k}
        name={name}
        num={num}
        value={v[k] || ""}
        set={(x) => put(k, x)}
      />
    );
  }
  function switchTo(m: string) {
    tab(m);
    fields({});
    pick("");
  }
  async function fetchData() {
    done(false);
    if (marketing) save(await api("/marketing/campaigns"));
    else {
      leads(
        officer
          ? await api("/crm/enquiries")
          : (await api<{ allAssigned: Lead[] }>("/crm/counsellor/queue"))
              .allAssigned,
      );
      if (officer) {
        counsellors(
          (
            await api<{ id: string; fullName: string }[]>("/crm/counsellors")
          ).map((x) => ({
            id: x.id,
            name: x.fullName,
          })),
        );
        sections(
          (
            await api<{
              sections: (Option & {
                batch?: { course?: { name: string }; startYear: number };
              })[];
            }>("/setup/overview")
          ).sections.map((x) => ({
            id: x.id,
            name: [x.batch?.course?.name, x.batch?.startYear, x.name]
              .filter(Boolean)
              .join(" · "),
          })),
        );
      }
    }
    done(true);
    return "";
  }
  useEffect(() => {
    void run(fetchData);
  }, []);
  const current = queue.find((x) => x.id === chosen),
    camp = items.find((x) => x.id === chosen);
  const open = queue.filter(
    (l) => !l.convertedStudent && !["LOST", "ADMITTED"].includes(l.stage),
  );
  function submit(
    label: string,
    path: string,
    data: object,
    enabled: boolean,
    method = "POST",
  ) {
    return (
      <Btn
        label={label}
        off={busy || !enabled}
        run={() =>
          Alert.alert(
            label,
            current?.applicantName || camp?.name || v.name || "Confirm details",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Confirm",
                onPress: () =>
                  void run(async () => {
                    const response = await api<{ activationCode?: string }>(
                      path,
                      method,
                      data,
                    );
                    if (response?.activationCode && active.current)
                      token(response.activationCode);
                    switchTo("list");
                    refresh();
                    try {
                      await fetchData();
                    } catch {
                      return "Saved. Refresh to see updated records.";
                    }
                    return "Saved successfully.";
                  }),
              },
            ],
          )
        }
      />
    );
  }
  const path = "/crm/enquiries/" + chosen;
  const choose = (id: string) => {
    fields({});
    pick(id);
  };
  const complete = (...ks: string[]) => ks.every((k) => !!v[k]?.trim());
  const date = v.date ? new Date(v.date + "T10:00:00+05:30") : null;
  const validDate =
    date &&
    /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === v.date;
  return (
    <View style={s.box}>
      <Text style={s.title}>
        {marketing ? "Campaigns" : officer ? "Admissions" : "My leads"}
      </Text>
      {secret && (
        <View style={s.box}>
          <Text>
            Give this activation code privately to the verified student. It is
            displayed once.
          </Text>
          <Text selectable style={s.bold}>
            {secret}
          </Text>
          <Btn label="Hide code" run={() => token("")} />
        </View>
      )}
      <Btn
        label="Refresh"
        off={busy}
        run={() =>
          void run(async () => {
            refresh();
            return fetchData();
          })
        }
      />
      {loaded && !busy && (
        <>
          {(marketing || officer) && (
            <Btn
              label={
                mode === "new"
                  ? "Back to list"
                  : marketing
                    ? "New campaign"
                    : "New enquiry"
              }
              run={() => switchTo(mode === "new" ? "list" : "new")}
            />
          )}
          {mode === "new" ? (
            <>
              {field("name", marketing ? "Campaign name" : "Applicant name")}
              {field("source", "Source tag")}
              {marketing ? (
                <>
                  {field("code", "Campaign code")}
                  {field("channel", "Channel")}
                  {field("budget", "Budget in rupees", true)}
                  {submit(
                    "Create campaign",
                    "/marketing/campaigns",
                    {
                      name: v.name,
                      code: v.code,
                      channel: v.channel,
                      sourceTag: v.source,
                      budgetPaise: Math.round(Number(v.budget) * 100),
                    },
                    complete("name", "source", "code", "channel", "budget") &&
                      /^\d+(\.\d{1,2})?$/.test(v.budget),
                  )}
                </>
              ) : (
                <>
                  {field("email", "Email")}
                  {field("phone", "Phone")}
                  {field("course", "Programme interest")}
                  {submit(
                    "Save enquiry",
                    "/crm/enquiries",
                    {
                      applicantName: v.name,
                      source: v.source,
                      email: v.email,
                      phone: v.phone,
                      courseInterest: v.course,
                    },
                    complete("name", "source", "email", "phone", "course") &&
                      v.email.includes("@"),
                  )}
                </>
              )}
            </>
          ) : marketing ? (
            <>
              <Select name="Campaign" items={items} id={chosen} set={choose} />
              {camp && (
                <>
                  <Text>
                    {camp.code} · {camp.sourceTag} · ₹
                    {camp.totalSpendPaise / 100} spent
                  </Text>
                  {field("amount", "Spend in rupees", true)}
                  {field("date", "Spend date YYYY-MM-DD")}
                  {submit(
                    "Log spend",
                    "/marketing/spend",
                    {
                      campaignId: chosen,
                      amountInr: Number(v.amount),
                      spendDate: v.date,
                    },
                    !!validDate &&
                      /^\d+(\.\d{1,2})?$/.test(v.amount) &&
                      Number(v.amount) > 0,
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <Text>
                {open.length} open · {open.filter((x) => !x.followUpAt).length}{" "}
                without follow-up dates
                {officer
                  ? " · " +
                    open.filter((x) => !x.counsellorId).length +
                    " unassigned"
                  : ""}
              </Text>
              <Select
                name="Lead"
                id={chosen}
                items={queue.map((l) => ({
                  id: l.id,
                  name:
                    l.applicantName +
                    " · " +
                    l.courseInterest +
                    " · " +
                    l.stage,
                }))}
                set={choose}
              />
              {current && (
                <>
                  <Text>
                    {current.handoffStatus || current.stage}
                    {current.contactOptOut ? " · Do not contact" : ""}
                  </Text>
                  {!current.convertedStudent && current.stage !== "LOST" && (
                    <>
                      {officer ? (
                        <>
                          <Select
                            name="Counsellor"
                            id={v.staff}
                            items={staff}
                            set={(x) => put("staff", x)}
                          />
                          {submit(
                            "Assign lead",
                            path + "/assign",
                            { counsellorUserId: v.staff },
                            !!v.staff && v.staff !== current.counsellorId,
                          )}
                          <Select
                            name="Section"
                            id={v.class}
                            items={classes}
                            set={(x) => put("class", x)}
                          />
                          {field("reg", "Official register number")}
                          {submit(
                            "Confirm enrollment",
                            path + "/convert",
                            { registerNumber: v.reg, sectionId: v.class },
                            complete("reg", "class"),
                          )}
                        </>
                      ) : (
                        <>
                          {field("note", "Activity or handoff note")}
                          {!current.contactOptOut && (
                            <>
                              {field(
                                "date",
                                "Next follow-up YYYY-MM-DD · 10 AM IST",
                              )}
                              {submit(
                                "Log call and follow-up",
                                path + "/activities",
                                {
                                  activityType: "CALL",
                                  summary: v.note,
                                  followUpAt: validDate
                                    ? date?.toISOString()
                                    : undefined,
                                },
                                complete("note") && !!validDate,
                              )}
                              {submit(
                                "Record contact opt-out",
                                path + "/activities",
                                {
                                  activityType: "SUPPRESSION",
                                  summary: v.note,
                                  contactOptOut: true,
                                },
                                complete("note"),
                              )}
                            </>
                          )}
                          {["CONTACTED", "VISIT", "APPLIED"].map((stage) => (
                            <View key={stage}>
                              {submit(
                                "Move to " + stage,
                                path + "/stage",
                                { stage },
                                stage !== current.stage,
                                "PATCH",
                              )}
                            </View>
                          ))}
                          {submit(
                            "Hand off for verification",
                            path + "/handoff",
                            { remarks: v.note },
                            complete("note"),
                          )}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {status}
    </View>
  );
}
const s = StyleSheet.create({
  stack: { gap: 6 },
  box: {
    padding: 14,
    gap: 10,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  title: { fontSize: 19, fontWeight: "700", color: "#110C2D" },
  bold: { fontSize: 15, fontWeight: "600", color: "#981A1E" },
  label: { color: "#334155", marginBottom: 5 },
  btn: {
    backgroundColor: "#FFF1F1",
    minHeight: 46,
    borderRadius: 12,
    padding: 12,
    justifyContent: "center",
  },
  input: {
    backgroundColor: "#F8FAFC",
    color: "#0F172A",
    borderColor: "#CBD5E1",
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 46,
    padding: 10,
    fontSize: 16,
  },
});
type Ticket = {
  id: string;
  title: string;
  description: string;
  status: string;
  reviewerRemarks?: string;
  requesterId: string;
  targetRole: string;
  proposedPatchJson?: Record<string, unknown>;
};
type Category = {
  code: string;
  label: string;
  targetRole: string;
  requireProof: boolean;
};
export function Requests({ api, role, userId }: Props & { userId: string }) {
  const [view, mode] = useState(""),
    [items, list] = useState<Ticket[]>([]),
    [cats, types] = useState<Category[]>([]),
    [id, choose] = useState(""),
    [title, name] = useState(""),
    [text, write] = useState(""),
    [proof, attach] = useState("");
  const { busy, run, status } = useJob();
  const category = cats.find((c) => c.code === id),
    item = items.find((c) => c.id === id);
  const readonly = role === Role.INTERNAL_AUDITOR;
  async function load(next: string) {
    mode("");
    choose("");
    name("");
    write("");
    attach("");
    list([]);
    types([]);
    if (next === "new")
      types(
        (await api<{ categories: Category[] }>("/requests/ticket-setup"))
          .categories,
      );
    else if (next) list(await api<Ticket[]>("/requests?scope=" + next));
    mode(next);
    return "";
  }
  function decide(decision: string) {
    if (!item) return;
    Alert.alert(decision, item.title, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Confirm",
        onPress: () =>
          void run(async () => {
            await api("/requests/" + item.id + "/decide", "POST", {
              decision,
              remarks: text,
            });
            await load("inbox");
            return "Decision saved.";
          }),
      },
    ]);
  }
  return (
    <View style={s.box}>
      <Text style={s.title}>Service requests</Text>
      {!busy && (
        <>
          {["mine", "inbox", ...(readonly ? [] : ["new"])].map((v, i) => (
            <Btn
              key={v}
              label={["My requests", "Assigned to my role", "New request"][i]}
              run={() => void run(() => load(v))}
            />
          ))}
          {view === "new" ? (
            <>
              <Select
                name="Category"
                items={cats.filter(c => role !== Role.PLATFORM_OWNER || c.code !== "IT_SUPPORT").map((c) => ({ id: c.code, name: c.label }))}
                id={id}
                set={(v) => {
                  choose(v);
                  attach("");
                }}
              />
              {category && (
                <>
                  <Text>For {category.targetRole.replace(/_/g, " ")}</Text>
                  <Field name="Subject" value={title} set={name} />
                  <Field name="Details" value={text} set={write} />
                  {category.requireProof && (
                    <Btn
                      label={proof ? "Photo attached" : "Attach photo evidence"}
                      run={() =>
                        void run(async () => {
                          const img = await Picker.launchImageLibraryAsync({
                            mediaTypes: ["images"],
                            quality: 0.8,
                          });
                          if (img.canceled) return "";
                          const a = img.assets[0];
                          const fd = new FormData();
                          fd.append("file", {
                            uri: a.uri,
                            name: a.fileName || "proof.jpg",
                            type: a.mimeType || "image/jpeg",
                          } as unknown as Blob);
                          fd.append("entityType", "ChangeRequest");
                          fd.append("entityId", "ticket-proof");
                          fd.append("category", "REQUEST_PROOF");
                          attach(
                            (
                              await api<{ id: string }>(
                                "/storage/upload",
                                "POST",
                                fd,
                              )
                            ).id,
                          );
                          return "Uploaded to campus storage.";
                        })
                      }
                    />
                  )}
                  <Btn
                    label="Send request"
                    off={
                      !title.trim() ||
                      !text.trim() ||
                      (category.requireProof && !proof)
                    }
                    run={() =>
                      void run(async () => {
                        await api("/requests", "POST", {
                          requestType: id,
                          targetRole: category.targetRole,
                          targetEntity: "General",
                          title,
                          description: text,
                          attachmentFileId: proof || undefined,
                        });
                        await load("mine");
                        return "Request submitted.";
                      })
                    }
                  />
                </>
              )}
            </>
          ) : view ? (
            <>
              {items.length ? (
                <Select
                  name="Request"
                  items={items.map((t) => ({
                    id: t.id,
                    name: t.title + " · " + t.status,
                  }))}
                  id={id}
                  set={(v) => {
                    choose(v);
                    write("");
                  }}
                />
              ) : (
                <Text>No requests here.</Text>
              )}
              {item && (
                <>
                  <Text>{item.description}</Text>
                  <Text>{item.reviewerRemarks}</Text>
                  {view === "inbox" &&
                    role !== Role.IT_ADMINISTRATOR &&
                    !readonly &&
                    item.status === "PENDING" &&
                    item.requesterId !== userId &&
                    item.targetRole === role && (
                      <>
                        <Text>
                          {JSON.stringify(item.proposedPatchJson ?? {})}
                        </Text>
                        <Field name="Review remarks" value={text} set={write} />
                        <Btn
                          off={!text.trim()}
                          label="Approve"
                          run={() => decide("APPROVED")}
                        />
                        <Btn
                          off={!text.trim()}
                          label="Reject"
                          run={() => decide("REJECTED")}
                        />
                      </>
                    )}
                </>
              )}
            </>
          ) : null}
        </>
      )}
      {status}
    </View>
  );
}
export function MarkDecision({
  role,
  api,
  refresh,
  mark,
}: {
  role: Role;
  api: Request;
  refresh: () => void;
  mark: {
    id: string;
    state: string;
    score: number;
    studentId?: string;
    assessmentName?: string;
  };
}) {
  const { busy, status, run } = useJob();
  const route = [
    {
      from: "DRAFT",
      to: "FACULTY_VERIFIED",
      role: Role.FACULTY,
      label: "Verify",
    },
    {
      from: "FACULTY_VERIFIED",
      to: "HOD_APPROVED",
      role: Role.HOD,
      label: "Approve",
    },
    {
      from: "HOD_APPROVED",
      to: "EXAM_CELL_VALIDATED",
      role: Role.EXAM_CELL_STAFF,
      label: "Validate",
    },
    {
      from: "EXAM_CELL_VALIDATED",
      to: "PUBLISHED",
      role: Role.EXAM_CONTROLLER,
      label: "Publish",
    },
  ].find((x) => x.role === role && x.from === mark.state);
  const [saved, done] = useState(false);
  if (!route || !mark.studentId) return null;
  return (
    <View>
      {!saved && (
        <Btn
          off={busy}
          label={route.label}
          run={() =>
            Alert.alert(
              route.label + " this mark?",
              (mark.assessmentName || "Assessment") +
                " · " +
                mark.score +
                "\nStudent ID " +
                mark.studentId,
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Confirm",
                  onPress: () =>
                    void run(async () => {
                      await api("/marks/" + mark.id + "/state", "POST", {
                        state: route.to,
                      });
                      done(true);
                      refresh();
                      return "Saved.";
                    }),
                },
              ],
            )
          }
        />
      )}
      {status}
    </View>
  );
}

export function AcademicsMobile({ api, role }: Props) {
  const [items, setItems] = useState<Array<{ id: string; title: string; kind: string; status: string }>>([]);
  const [mentoring, setMentoring] = useState<Array<{ id: string; meetingAt: string; status: string }>>([]);
  const { busy, run, status } = useJob();
  const canUse = [Role.STUDENT, Role.FACULTY, Role.CLASS_ADVISOR, Role.HOD].includes(role);
  useEffect(() => {
    if (!canUse) return;
    void run(async () => {
      setItems(await api<typeof items>("/academics/learning-items").catch(() => []));
      setMentoring(await api<typeof mentoring>("/academics/mentoring").catch(() => []));
      return "";
    });
  }, [role]);
  if (!canUse) return null;
  return (
    <View style={s.box}>
      <Text style={s.title}>Learning &amp; Mentoring</Text>
      <Text>{items.length} learning items · {mentoring.length} mentoring logs</Text>
      {items.slice(0, 3).map((it) => (
        <View key={it.id} style={s.box}>
          <Text style={s.bold}>{it.title}</Text>
          <Text>{it.kind} · {it.status}</Text>
          {role === Role.STUDENT && (
            <Btn
              label="Submit assignment"
              off={busy}
              run={() =>
                void run(async () => {
                  await api("/academics/learning-items/" + it.id + "/submit", "POST");
                  return "Submitted cleanly.";
                })
              }
            />
          )}
        </View>
      ))}
      {status ? <Text>{status}</Text> : null}
    </View>
  );
}

export function ServiceAccessMobile({ api, role }: Props) {
  const [records, setRecords] = useState<Array<{ id: string; status: string; student?: { registerNumber: string; fullName: string } }>>([]);
  const [stuId, setStuId] = useState("");
  const { busy, run, status } = useJob();
  const svcRoles = [Role.LIBRARIAN, Role.HOSTEL_WARDEN, Role.TRANSPORT_MANAGER, Role.MESS_MANAGER, Role.PLACEMENT_OFFICER];
  const enabled = svcRoles.includes(role);
  useEffect(() => {
    if (!enabled) return;
    void run(async () => {
      setRecords(await api<typeof records>("/ops/service-access").catch(() => []));
      return "";
    });
  }, [role]);
  if (!enabled) return null;
  return (
    <View style={s.box}>
      <Text style={s.title}>Service Student Access ({records.length})</Text>
      <Field name="Student Register No" value={stuId} set={setStuId} />
      <Btn
        label="Grant Service Access"
        off={busy || !stuId.trim()}
        run={() =>
          void run(async () => {
            await api("/ops/service-access", "POST", { studentId: stuId.trim() });
            setRecords(await api<typeof records>("/ops/service-access").catch(() => []));
            setStuId("");
            return "Access granted.";
          })
        }
      />
      {records.slice(0, 3).map((r) => (
        <Text key={r.id}>
          {r.student?.registerNumber || r.id.slice(0, 8)} · {r.status}
        </Text>
      ))}
      {status ? <Text>{status}</Text> : null}
    </View>
  );
}
