"use client";

import { useState } from "react";
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input } from "@fluentui/react-components";

/**
 * First launch: a small dialog over the real window. One question, then the app.
 * Nothing is a gate to get past; it only asks what to call the person.
 */
export function Entry({ onEnter }: { onEnter: (name: string) => void }) {
  const [name, setName] = useState("");
  const ready = name.trim().length > 0;
  return (
    <Dialog open modalType="alert">
      <DialogSurface data-testid="entry" style={{ width: 420, maxWidth: "92vw" }}>
        <form onSubmit={(e) => { e.preventDefault(); if (ready) onEnter(name); }}>
          <DialogBody>
            <DialogTitle>Welcome to SDEX Studio</DialogTitle>
            <DialogContent>
              <p style={{ margin: "0 0 14px", color: "var(--fg-2)", fontSize: 13 }}>
                Build interfaces with an agent and edit them block by block. Everything stays on this machine.
              </p>
              <Field label="What should this copy call you?">
                <Input
                  data-testid="entry-name"
                  autoFocus
                  value={name}
                  maxLength={40}
                  placeholder="Your name"
                  onChange={(_, d) => setName(d.value)}
                />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" type="submit" disabled={!ready} data-testid="entry-start">Continue</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
