"use client";

const STORAGE_KEY = "diplo.passcode";

export function loadPasscode(): string {
  return window.localStorage.getItem(STORAGE_KEY) ?? "";
}

export function savePasscode(passcode: string): void {
  window.localStorage.setItem(STORAGE_KEY, passcode.trim());
}
