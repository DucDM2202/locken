"use client";

import { useActionState } from "react";
import {
  createGroupAction,
  joinGroupAction,
  updateProfileAction,
  type ActionState,
} from "@/app/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/submit-button";

function ErrorText({ state }: { state: ActionState }) {
  return state?.error ? <p className="text-sm text-destructive">{state.error}</p> : null;
}

export function CreateGroupForm() {
  const [state, action] = useActionState(createGroupAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <Label htmlFor="group-name">Tên nhóm</Label>
      <Input
        id="group-name"
        name="name"
        required
        maxLength={50}
        placeholder="VD: Hội IELTS 7.0"
        className="h-12 text-base"
      />
      <ErrorText state={state} />
      <SubmitButton pendingText="Đang tạo…">Tạo nhóm</SubmitButton>
    </form>
  );
}

export function JoinByCodeForm({ defaultCode }: { defaultCode?: string }) {
  const [state, action] = useActionState(joinGroupAction, undefined);
  return (
    <form action={action} className="space-y-3">
      {!defaultCode && (
        <>
          <Label htmlFor="code">Mã mời</Label>
          <Input
            id="code"
            name="code"
            required
            maxLength={12}
            placeholder="K7Q2XM"
            autoCapitalize="characters"
            autoComplete="off"
            className="h-12 font-mono text-base tracking-widest uppercase"
          />
        </>
      )}
      {defaultCode && <input type="hidden" name="code" value={defaultCode} />}
      <ErrorText state={state} />
      <SubmitButton variant={defaultCode ? "default" : "outline"} pendingText="Đang vào nhóm…">
        Tham gia nhóm
      </SubmitButton>
    </form>
  );
}

export function ProfileForm({
  defaultName,
  next,
  submitLabel = "Lưu",
}: {
  defaultName: string;
  next?: string;
  submitLabel?: string;
}) {
  const [state, action] = useActionState(updateProfileAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <Label htmlFor="display-name">Tên hiển thị</Label>
      <Input
        id="display-name"
        name="name"
        required
        maxLength={30}
        defaultValue={defaultName}
        className="h-12 text-base"
      />
      {next && <input type="hidden" name="next" value={next} />}
      <ErrorText state={state} />
      {state?.ok && <p className="text-sm text-emerald-400">Đã lưu</p>}
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}
