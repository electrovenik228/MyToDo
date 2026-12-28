export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      budgets: {
        Row: {
          category_id: string;
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["category_kind"];
          limit_amount: number;
          month: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          id?: string;
          kind?: never;
          limit_amount: number;
          month: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          id?: string;
          kind?: never;
          limit_amount?: number;
          month?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budgets_user_id_category_id_kind_fkey";
            columns: ["user_id", "category_id", "kind"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["user_id", "id", "kind"];
          },
        ];
      };
      categories: {
        Row: {
          archived: boolean;
          created_at: string;
          icon: string | null;
          id: string;
          kind: Database["public"]["Enums"]["category_kind"];
          name: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          created_at?: string;
          icon?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["category_kind"];
          name: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived?: boolean;
          created_at?: string;
          icon?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["category_kind"];
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      debt_payments: {
        Row: {
          amount: number;
          created_at: string;
          debt_id: string;
          id: string;
          paid_on: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          debt_id: string;
          id?: string;
          paid_on: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          debt_id?: string;
          id?: string;
          paid_on?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "debt_payments_user_id_debt_id_fkey";
            columns: ["user_id", "debt_id"];
            isOneToOne: false;
            referencedRelation: "debts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "debt_payments_user_id_debt_id_fkey";
            columns: ["user_id", "debt_id"];
            isOneToOne: false;
            referencedRelation: "debts_with_balance";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      debts: {
        Row: {
          amount: number;
          counterparty: string;
          created_at: string;
          direction: Database["public"]["Enums"]["debt_direction"];
          due_on: string | null;
          id: string;
          note: string | null;
          opened_on: string;
          status: Database["public"]["Enums"]["debt_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          counterparty: string;
          created_at?: string;
          direction: Database["public"]["Enums"]["debt_direction"];
          due_on?: string | null;
          id?: string;
          note?: string | null;
          opened_on: string;
          status?: Database["public"]["Enums"]["debt_status"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          counterparty?: string;
          created_at?: string;
          direction?: Database["public"]["Enums"]["debt_direction"];
          due_on?: string | null;
          id?: string;
          note?: string | null;
          opened_on?: string;
          status?: Database["public"]["Enums"]["debt_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      github_webhooks: {
        Row: {
          created_at: string;
          hook_id: number;
          id: string;
          repo: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          hook_id: number;
          id?: string;
          repo: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          hook_id?: number;
          id?: string;
          repo?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      goals: {
        Row: {
          created_at: string;
          current_value: number;
          id: string;
          period: Database["public"]["Enums"]["goal_period"];
          period_start: string;
          target_value: number;
          title: string;
          unit: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          current_value?: number;
          id?: string;
          period: Database["public"]["Enums"]["goal_period"];
          period_start: string;
          target_value: number;
          title: string;
          unit?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          current_value?: number;
          id?: string;
          period?: Database["public"]["Enums"]["goal_period"];
          period_start?: string;
          target_value?: number;
          title?: string;
          unit?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      habit_logs: {
        Row: {
          created_at: string;
          habit_id: string;
          id: string;
          log_date: string;
          updated_at: string;
          user_id: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          habit_id: string;
          id?: string;
          log_date: string;
          updated_at?: string;
          user_id?: string;
          value: number;
        };
        Update: {
          created_at?: string;
          habit_id?: string;
          id?: string;
          log_date?: string;
          updated_at?: string;
          user_id?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: "habit_logs_user_id_habit_id_fkey";
            columns: ["user_id", "habit_id"];
            isOneToOne: false;
            referencedRelation: "habit_history";
            referencedColumns: ["user_id", "habit_id"];
          },
          {
            foreignKeyName: "habit_logs_user_id_habit_id_fkey";
            columns: ["user_id", "habit_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      habit_versions: {
        Row: {
          created_at: string;
          effective_from: string;
          habit_id: string;
          id: string;
          schedule_days: number[];
          target_max: number | null;
          target_min: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          effective_from: string;
          habit_id: string;
          id?: string;
          schedule_days: number[];
          target_max?: number | null;
          target_min: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          effective_from?: string;
          habit_id?: string;
          id?: string;
          schedule_days?: number[];
          target_max?: number | null;
          target_min?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "habit_versions_user_id_habit_id_fkey";
            columns: ["user_id", "habit_id"];
            isOneToOne: false;
            referencedRelation: "habit_history";
            referencedColumns: ["user_id", "habit_id"];
          },
          {
            foreignKeyName: "habit_versions_user_id_habit_id_fkey";
            columns: ["user_id", "habit_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      habits: {
        Row: {
          archived: boolean;
          created_at: string;
          icon: string | null;
          id: string;
          kind: Database["public"]["Enums"]["habit_kind"];
          remind_time: string | null;
          schedule_days: number[];
          target_max: number | null;
          target_min: number;
          title: string;
          unit: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          created_at?: string;
          icon?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["habit_kind"];
          remind_time?: string | null;
          schedule_days?: number[];
          target_max?: number | null;
          target_min?: number;
          title: string;
          unit?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived?: boolean;
          created_at?: string;
          icon?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["habit_kind"];
          remind_time?: string | null;
          schedule_days?: number[];
          target_max?: number | null;
          target_min?: number;
          title?: string;
          unit?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      notification_log: {
        Row: {
          channel: Database["public"]["Enums"]["notification_channel"];
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["notification_kind"];
          ref_id: string | null;
          scheduled_for: string;
          sent_at: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          id?: string;
          kind: Database["public"]["Enums"]["notification_kind"];
          ref_id?: string | null;
          scheduled_for: string;
          sent_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          channel?: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["notification_kind"];
          ref_id?: string | null;
          scheduled_for?: string;
          sent_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          evening_time: string;
          id: string;
          midday_time: string;
          morning_time: string;
          push_enabled: boolean;
          telegram_chat_id: number | null;
          telegram_enabled: boolean;
          telegram_link_code: string | null;
          telegram_link_expires_at: string | null;
          timezone: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          evening_time?: string;
          id?: string;
          midday_time?: string;
          morning_time?: string;
          push_enabled?: boolean;
          telegram_chat_id?: number | null;
          telegram_enabled?: boolean;
          telegram_link_code?: string | null;
          telegram_link_expires_at?: string | null;
          timezone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          evening_time?: string;
          id?: string;
          midday_time?: string;
          morning_time?: string;
          push_enabled?: boolean;
          telegram_chat_id?: number | null;
          telegram_enabled?: boolean;
          telegram_link_code?: string | null;
          telegram_link_expires_at?: string | null;
          timezone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      project_commits: {
        Row: {
          author: string;
          committed_at: string;
          created_at: string;
          id: string;
          message: string;
          project_id: string;
          repo: string;
          sha: string;
          updated_at: string;
          url: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          author: string;
          committed_at: string;
          created_at?: string;
          id?: string;
          message: string;
          project_id: string;
          repo: string;
          sha: string;
          updated_at?: string;
          url: string;
          user_id?: string;
        };
        Update: {
          author?: string;
          committed_at?: string;
          created_at?: string;
          id?: string;
          message?: string;
          project_id?: string;
          repo?: string;
          sha?: string;
          updated_at?: string;
          url?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_commits_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_github";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "project_commits_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_stats";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "project_commits_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      project_status_log: {
        Row: {
          changed_at: string;
          created_at: string;
          from_status: Database["public"]["Enums"]["project_status"] | null;
          id: string;
          project_id: string;
          to_status: Database["public"]["Enums"]["project_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["project_status"] | null;
          id?: string;
          project_id: string;
          to_status: Database["public"]["Enums"]["project_status"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          changed_at?: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["project_status"] | null;
          id?: string;
          project_id?: string;
          to_status?: Database["public"]["Enums"]["project_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_status_log_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_github";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "project_status_log_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_stats";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "project_status_log_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      projects: {
        Row: {
          budget: number | null;
          client: string | null;
          color: string | null;
          created_at: string;
          deadline: string | null;
          description_md: string | null;
          github_branch: string | null;
          github_error: string | null;
          github_hook_missing: boolean;
          github_repo: string | null;
          github_synced_at: string | null;
          id: string;
          links: NonNullable<Json>;
          position: number;
          priority: Database["public"]["Enums"]["project_priority"];
          status: Database["public"]["Enums"]["project_status"];
          summary: string | null;
          tags: string[];
          title: string;
          type: Database["public"]["Enums"]["project_type"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          budget?: number | null;
          client?: string | null;
          color?: string | null;
          created_at?: string;
          deadline?: string | null;
          description_md?: string | null;
          github_branch?: string | null;
          github_error?: string | null;
          github_hook_missing?: boolean;
          github_repo?: string | null;
          github_synced_at?: string | null;
          id?: string;
          links?: NonNullable<Json>;
          position?: number;
          priority?: Database["public"]["Enums"]["project_priority"];
          status?: Database["public"]["Enums"]["project_status"];
          summary?: string | null;
          tags?: string[];
          title: string;
          type?: Database["public"]["Enums"]["project_type"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          budget?: number | null;
          client?: string | null;
          color?: string | null;
          created_at?: string;
          deadline?: string | null;
          description_md?: string | null;
          github_branch?: string | null;
          github_error?: string | null;
          github_hook_missing?: boolean;
          github_repo?: string | null;
          github_synced_at?: string | null;
          id?: string;
          links?: NonNullable<Json>;
          position?: number;
          priority?: Database["public"]["Enums"]["project_priority"];
          status?: Database["public"]["Enums"]["project_status"];
          summary?: string | null;
          tags?: string[];
          title?: string;
          type?: Database["public"]["Enums"]["project_type"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          updated_at: string;
          user_agent: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      recurring_payments: {
        Row: {
          active: boolean;
          amount: number;
          category_id: string;
          created_at: string;
          day_of_month: number;
          id: string;
          kind: Database["public"]["Enums"]["category_kind"];
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          amount: number;
          category_id: string;
          created_at?: string;
          day_of_month: number;
          id?: string;
          kind?: never;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          active?: boolean;
          amount?: number;
          category_id?: string;
          created_at?: string;
          day_of_month?: number;
          id?: string;
          kind?: never;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_payments_user_id_category_id_kind_fkey";
            columns: ["user_id", "category_id", "kind"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["user_id", "id", "kind"];
          },
        ];
      };
      task_series: {
        Row: {
          active: boolean;
          checklist: NonNullable<Json>;
          created_at: string;
          due_time: string | null;
          duration_min: number | null;
          id: string;
          notes: string | null;
          priority: number;
          project_id: string | null;
          recurrence: NonNullable<Json>;
          remind_time: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          checklist?: NonNullable<Json>;
          created_at?: string;
          due_time?: string | null;
          duration_min?: number | null;
          id?: string;
          notes?: string | null;
          priority?: number;
          project_id?: string | null;
          recurrence: NonNullable<Json>;
          remind_time?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          active?: boolean;
          checklist?: NonNullable<Json>;
          created_at?: string;
          due_time?: string | null;
          duration_min?: number | null;
          id?: string;
          notes?: string | null;
          priority?: number;
          project_id?: string | null;
          recurrence?: NonNullable<Json>;
          remind_time?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_series_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_github";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "task_series_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_stats";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "task_series_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      tasks: {
        Row: {
          checklist: NonNullable<Json>;
          completed_at: string | null;
          created_at: string;
          due_date: string | null;
          due_time: string | null;
          duration_min: number | null;
          id: string;
          notes: string | null;
          position: number;
          priority: number;
          project_id: string | null;
          remind_at: string | null;
          series_id: string | null;
          spawned_from: string | null;
          status: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          checklist?: NonNullable<Json>;
          completed_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          due_time?: string | null;
          duration_min?: number | null;
          id?: string;
          notes?: string | null;
          position?: number;
          priority?: number;
          project_id?: string | null;
          remind_at?: string | null;
          series_id?: string | null;
          spawned_from?: string | null;
          status?: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          checklist?: NonNullable<Json>;
          completed_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          due_time?: string | null;
          duration_min?: number | null;
          id?: string;
          notes?: string | null;
          position?: number;
          priority?: number;
          project_id?: string | null;
          remind_at?: string | null;
          series_id?: string | null;
          spawned_from?: string | null;
          status?: Database["public"]["Enums"]["task_status"];
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_github";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "tasks_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_stats";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "tasks_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "tasks_user_id_series_id_fkey";
            columns: ["user_id", "series_id"];
            isOneToOne: false;
            referencedRelation: "task_series";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "tasks_user_id_spawned_from_fkey";
            columns: ["user_id", "spawned_from"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      transactions: {
        Row: {
          amount: number;
          category_id: string;
          created_at: string;
          debt_payment_id: string | null;
          id: string;
          kind: Database["public"]["Enums"]["category_kind"];
          note: string | null;
          occurred_on: string;
          project_id: string | null;
          source: Database["public"]["Enums"]["transaction_source"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category_id: string;
          created_at?: string;
          debt_payment_id?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["category_kind"];
          note?: string | null;
          occurred_on: string;
          project_id?: string | null;
          source?: Database["public"]["Enums"]["transaction_source"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          category_id?: string;
          created_at?: string;
          debt_payment_id?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["category_kind"];
          note?: string | null;
          occurred_on?: string;
          project_id?: string | null;
          source?: Database["public"]["Enums"]["transaction_source"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_user_id_category_id_kind_fkey";
            columns: ["user_id", "category_id", "kind"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["user_id", "id", "kind"];
          },
          {
            foreignKeyName: "transactions_user_id_debt_payment_id_fkey";
            columns: ["user_id", "debt_payment_id"];
            isOneToOne: false;
            referencedRelation: "debt_payments";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "transactions_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_github";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "transactions_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "project_stats";
            referencedColumns: ["user_id", "project_id"];
          },
          {
            foreignKeyName: "transactions_user_id_project_id_fkey";
            columns: ["user_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
    };
    Views: {
      debts_with_balance: {
        Row: {
          amount: number;
          balance: number | null;
          counterparty: string;
          created_at: string;
          direction: Database["public"]["Enums"]["debt_direction"];
          due_on: string | null;
          id: string;
          note: string | null;
          opened_on: string;
          paid: number | null;
          status: Database["public"]["Enums"]["debt_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      habit_history: {
        Row: {
          created_on: string | null;
          habit_id: string;
          logs: Json | null;
          user_id: string;
          versions: Json | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      project_github: {
        Row: {
          author: string | null;
          committed_at: string | null;
          github_branch: string | null;
          github_error: string | null;
          github_hook_missing: boolean;
          github_repo: string | null;
          github_synced_at: string | null;
          message: string | null;
          project_id: string;
          sha: string | null;
          url: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
      project_stats: {
        Row: {
          expense: number | null;
          income: number | null;
          project_id: string;
          tasks_done: number | null;
          tasks_total: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      complete_task: {
        Args: { p_id: string; p_next_due?: string };
        Returns: {
          checklist: NonNullable<Json>;
          completed_at: string | null;
          created_at: string;
          due_date: string | null;
          due_time: string | null;
          duration_min: number | null;
          id: string;
          notes: string | null;
          position: number;
          priority: number;
          project_id: string | null;
          remind_at: string | null;
          series_id: string | null;
          spawned_from: string | null;
          status: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "tasks";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      reopen_task: {
        Args: {
          p_id: string;
          p_status?: Database["public"]["Enums"]["task_status"];
        };
        Returns: undefined;
      };
      set_task_dates: {
        Args: { p_changes: Json };
        Returns: {
          checklist: NonNullable<Json>;
          completed_at: string | null;
          created_at: string;
          due_date: string | null;
          due_time: string | null;
          duration_min: number | null;
          id: string;
          notes: string | null;
          position: number;
          priority: number;
          project_id: string | null;
          remind_at: string | null;
          series_id: string | null;
          spawned_from: string | null;
          status: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "tasks";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      skip_task: {
        Args: { p_id: string; p_next_due: string };
        Returns: {
          checklist: NonNullable<Json>;
          completed_at: string | null;
          created_at: string;
          due_date: string | null;
          due_time: string | null;
          duration_min: number | null;
          id: string;
          notes: string | null;
          position: number;
          priority: number;
          project_id: string | null;
          remind_at: string | null;
          series_id: string | null;
          spawned_from: string | null;
          status: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "tasks";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      spawn_next_task: {
        Args: {
          p_next_due: string;
          t: Omit<
            Database["public"]["Tables"]["tasks"]["Row"],
            Database["public"]["Tables"]["tasks"]["ComputedFields"]
          >;
        };
        Returns: {
          checklist: NonNullable<Json>;
          completed_at: string | null;
          created_at: string;
          due_date: string | null;
          due_time: string | null;
          duration_min: number | null;
          id: string;
          notes: string | null;
          position: number;
          priority: number;
          project_id: string | null;
          remind_at: string | null;
          series_id: string | null;
          spawned_from: string | null;
          status: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "tasks";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      category_kind: "income" | "expense";
      debt_direction: "i_owe" | "owed_to_me";
      debt_status: "open" | "closed";
      goal_period: "week" | "month";
      habit_kind: "boolean" | "count" | "duration";
      notification_channel: "telegram" | "push";
      notification_kind:
        | "morning"
        | "midday"
        | "evening"
        | "task"
        | "habit"
        | "debt"
        | "recurring_payment";
      project_priority: "low" | "medium" | "high";
      project_status:
        "idea" | "potential" | "in_progress" | "paused" | "done" | "archived";
      project_type: "client" | "own" | "study" | "course" | "content";
      task_status: "todo" | "in_progress" | "done";
      transaction_source: "app" | "telegram";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      category_kind: ["income", "expense"],
      debt_direction: ["i_owe", "owed_to_me"],
      debt_status: ["open", "closed"],
      goal_period: ["week", "month"],
      habit_kind: ["boolean", "count", "duration"],
      notification_channel: ["telegram", "push"],
      notification_kind: [
        "morning",
        "midday",
        "evening",
        "task",
        "habit",
        "debt",
        "recurring_payment",
      ],
      project_priority: ["low", "medium", "high"],
      project_status: [
        "idea",
        "potential",
        "in_progress",
        "paused",
        "done",
        "archived",
      ],
      project_type: ["client", "own", "study", "course", "content"],
      task_status: ["todo", "in_progress", "done"],
      transaction_source: ["app", "telegram"],
    },
  },
} as const;
