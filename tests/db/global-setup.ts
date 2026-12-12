import type { TestProject } from "vitest/node";
import {
  getLocalSupabase,
  type LocalSupabase,
} from "../support/local-supabase";

declare module "vitest" {
  export interface ProvidedContext {
    supabase: LocalSupabase;
  }
}

export default function setup(project: TestProject) {
  project.provide("supabase", getLocalSupabase());
}
