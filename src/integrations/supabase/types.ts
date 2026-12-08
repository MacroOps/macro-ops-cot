export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      alert_events: {
        Row: {
          acknowledged: boolean
          alert_id: string
          fired_at: string
          id: string
          indicator_value: number
          message: string | null
          outseta_person_uid: string | null
          percentile: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledged?: boolean
          alert_id: string
          fired_at?: string
          id?: string
          indicator_value: number
          message?: string | null
          outseta_person_uid?: string | null
          percentile?: number | null
          user_id?: string | null
        }
        Update: {
          acknowledged?: boolean
          alert_id?: string
          fired_at?: string
          id?: string
          indicator_value?: number
          message?: string | null
          outseta_person_uid?: string | null
          percentile?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alert_events_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          active: boolean
          cooldown_minutes: number
          created_at: string
          id: string
          indicator_key: string
          last_fired_at: string | null
          last_value: number | null
          name: string
          operator: string
          outseta_person_uid: string | null
          regime_filter: string | null
          threshold: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cooldown_minutes?: number
          created_at?: string
          id?: string
          indicator_key: string
          last_fired_at?: string | null
          last_value?: number | null
          name: string
          operator: string
          outseta_person_uid?: string | null
          regime_filter?: string | null
          threshold: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          cooldown_minutes?: number
          created_at?: string
          id?: string
          indicator_key?: string
          last_fired_at?: string | null
          last_value?: number | null
          name?: string
          operator?: string
          outseta_person_uid?: string | null
          regime_filter?: string | null
          threshold?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      backtest_runs: {
        Row: {
          created_at: string
          id: string
          indicator_key: string
          label: string | null
          outseta_person_uid: string | null
          params: NonNullable<Json>
          source: string
          stats: NonNullable<Json>
          symbol: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          indicator_key: string
          label?: string | null
          outseta_person_uid?: string | null
          params?: NonNullable<Json>
          source?: string
          stats?: NonNullable<Json>
          symbol?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          indicator_key?: string
          label?: string | null
          outseta_person_uid?: string | null
          params?: NonNullable<Json>
          source?: string
          stats?: NonNullable<Json>
          symbol?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      community_alpha_runs: {
        Row: {
          ai_calls: number
          ai_credits: number
          anchors: string[]
          check_input_tokens: number
          check_output_tokens: number
          credits_used: number | null
          dm_sent_at: string | null
          dm_text: string | null
          extract_input_tokens: number
          extract_output_tokens: number
          finalized_at: string | null
          finished_at: string | null
          id: string
          is_manual: boolean
          mode: string
          started_at: string | null
          status: string
          summary: string | null
          token_usage: Json | null
          trigger: string
          warnings: Json | null
        }
        ComputedFields: never
        Insert: {
          ai_calls?: number
          ai_credits?: number
          anchors?: string[]
          check_input_tokens?: number
          check_output_tokens?: number
          credits_used?: number | null
          dm_sent_at?: string | null
          dm_text?: string | null
          extract_input_tokens?: number
          extract_output_tokens?: number
          finalized_at?: string | null
          finished_at?: string | null
          id?: string
          is_manual?: boolean
          mode: string
          started_at?: string | null
          status?: string
          summary?: string | null
          token_usage?: Json | null
          trigger: string
          warnings?: Json | null
        }
        Update: {
          ai_calls?: number
          ai_credits?: number
          anchors?: string[]
          check_input_tokens?: number
          check_output_tokens?: number
          credits_used?: number | null
          dm_sent_at?: string | null
          dm_text?: string | null
          extract_input_tokens?: number
          extract_output_tokens?: number
          finalized_at?: string | null
          finished_at?: string | null
          id?: string
          is_manual?: boolean
          mode?: string
          started_at?: string | null
          status?: string
          summary?: string | null
          token_usage?: Json | null
          trigger?: string
          warnings?: Json | null
        }
        Relationships: []
      }
      community_alpha_state: {
        Row: {
          id: number
          last_anchor_at: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          id: number
          last_anchor_at: string
          updated_at?: string | null
        }
        Update: {
          id?: number
          last_anchor_at?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      community_alpha_tasks: {
        Row: {
          anchor_date: string
          attempts: number
          channel_id: string
          channel_name: string
          check_input_tokens: number | null
          check_output_tokens: number | null
          error: string | null
          finished_at: string | null
          id: string
          ideas: Json | null
          input_tokens: number | null
          messages_fetched: number | null
          output_tokens: number | null
          rejected: Json | null
          review: Json | null
          run_id: string | null
          started_at: string | null
          status: string
          tactical_author_excluded: number | null
          tactical_dropped: number | null
          team_excluded: number | null
          tighter_filter: boolean
        }
        ComputedFields: never
        Insert: {
          anchor_date: string
          attempts?: number
          channel_id: string
          channel_name: string
          check_input_tokens?: number | null
          check_output_tokens?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          ideas?: Json | null
          input_tokens?: number | null
          messages_fetched?: number | null
          output_tokens?: number | null
          rejected?: Json | null
          review?: Json | null
          run_id?: string | null
          started_at?: string | null
          status?: string
          tactical_author_excluded?: number | null
          tactical_dropped?: number | null
          team_excluded?: number | null
          tighter_filter?: boolean
        }
        Update: {
          anchor_date?: string
          attempts?: number
          channel_id?: string
          channel_name?: string
          check_input_tokens?: number | null
          check_output_tokens?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          ideas?: Json | null
          input_tokens?: number | null
          messages_fetched?: number | null
          output_tokens?: number | null
          rejected?: Json | null
          review?: Json | null
          run_id?: string | null
          started_at?: string | null
          status?: string
          tactical_author_excluded?: number | null
          tactical_dropped?: number | null
          team_excluded?: number | null
          tighter_filter?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "community_alpha_tasks_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "community_alpha_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      community_alpha_weeks: {
        Row: {
          anchor_at: string
          channel_status: NonNullable<Json>
          channels_scanned: number
          created_at: string | null
          ideas: NonNullable<Json>
          ideas_count: number
          run_at: string
          source: string
          tactical_excluded_count: number
          team_excluded_count: number
          updated_at: string | null
          week_date: string
          window_end: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          anchor_at: string
          channel_status?: NonNullable<Json>
          channels_scanned?: number
          created_at?: string | null
          ideas?: NonNullable<Json>
          ideas_count?: number
          run_at: string
          source?: string
          tactical_excluded_count?: number
          team_excluded_count?: number
          updated_at?: string | null
          week_date: string
          window_end: string
          window_start: string
        }
        Update: {
          anchor_at?: string
          channel_status?: NonNullable<Json>
          channels_scanned?: number
          created_at?: string | null
          ideas?: NonNullable<Json>
          ideas_count?: number
          run_at?: string
          source?: string
          tactical_excluded_count?: number
          team_excluded_count?: number
          updated_at?: string | null
          week_date?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      community_alpha_weeks_staging: {
        Row: {
          anchor_at: string
          channel_status: NonNullable<Json>
          channels_scanned: number
          created_at: string | null
          ideas: NonNullable<Json>
          ideas_count: number
          run_at: string
          source: string
          tactical_excluded_count: number
          team_excluded_count: number
          updated_at: string | null
          week_date: string
          window_end: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          anchor_at: string
          channel_status?: NonNullable<Json>
          channels_scanned?: number
          created_at?: string | null
          ideas?: NonNullable<Json>
          ideas_count?: number
          run_at: string
          source?: string
          tactical_excluded_count?: number
          team_excluded_count?: number
          updated_at?: string | null
          week_date: string
          window_end: string
          window_start: string
        }
        Update: {
          anchor_at?: string
          channel_status?: NonNullable<Json>
          channels_scanned?: number
          created_at?: string | null
          ideas?: NonNullable<Json>
          ideas_count?: number
          run_at?: string
          source?: string
          tactical_excluded_count?: number
          team_excluded_count?: number
          updated_at?: string | null
          week_date?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      cot_reports: {
        Row: {
          created_at: string
          format: Database["public"]["Enums"]["report_format"]
          id: string
          market_id: string
          open_interest: number | null
          release_date: string | null
          report_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          format: Database["public"]["Enums"]["report_format"]
          id?: string
          market_id: string
          open_interest?: number | null
          release_date?: string | null
          report_date: string
        }
        Update: {
          created_at?: string
          format?: Database["public"]["Enums"]["report_format"]
          id?: string
          market_id?: string
          open_interest?: number | null
          release_date?: string | null
          report_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "cot_reports_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_briefings: {
        Row: {
          briefing_date: string
          created_at: string
          highlights: NonNullable<Json>
          id: string
          markdown: string
          model: string | null
          snapshot: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          briefing_date: string
          created_at?: string
          highlights?: NonNullable<Json>
          id?: string
          markdown: string
          model?: string | null
          snapshot?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          briefing_date?: string
          created_at?: string
          highlights?: NonNullable<Json>
          id?: string
          markdown?: string
          model?: string | null
          snapshot?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      dashboard_payload_cache: {
        Row: {
          id: number
          payload: NonNullable<Json>
          refreshed_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          payload: NonNullable<Json>
          refreshed_at?: string
        }
        Update: {
          id?: number
          payload?: NonNullable<Json>
          refreshed_at?: string
        }
        Relationships: []
      }
      dt_portfolio_price_state: {
        Row: {
          id: number
          last_error: string | null
          last_refresh_at: string | null
        }
        ComputedFields: never
        Insert: {
          id: number
          last_error?: string | null
          last_refresh_at?: string | null
        }
        Update: {
          id?: number
          last_error?: string | null
          last_refresh_at?: string | null
        }
        Relationships: []
      }
      dt_portfolio_prices: {
        Row: {
          as_of: string
          close: number
          fetched_at: string
          source: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          close: number
          fetched_at?: string
          source?: string
          symbol: string
        }
        Update: {
          as_of?: string
          close?: number
          fetched_at?: string
          source?: string
          symbol?: string
        }
        Relationships: []
      }
      dual_trend_members: {
        Row: {
          as_of: string
          name: string | null
          sub_group: string | null
          symbol: string
          universe: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          name?: string | null
          sub_group?: string | null
          symbol: string
          universe: string
        }
        Update: {
          as_of?: string
          name?: string | null
          sub_group?: string | null
          symbol?: string
          universe?: string
        }
        Relationships: []
      }
      dual_trend_return_runs: {
        Row: {
          as_of: string
          cursor: number
          error: string | null
          failed_symbols: NonNullable<Json>
          finished_at: string | null
          heartbeat_at: string
          meta_error: string | null
          meta_mismatch: NonNullable<Json>
          meta_missing: NonNullable<Json>
          phase: string
          requests: number
          signals_ready_at: string | null
          started_at: string
          status: string
          symbols: NonNullable<Json>
          symbols_done: number
          symbols_total: number
        }
        ComputedFields: never
        Insert: {
          as_of: string
          cursor?: number
          error?: string | null
          failed_symbols?: NonNullable<Json>
          finished_at?: string | null
          heartbeat_at?: string
          meta_error?: string | null
          meta_mismatch?: NonNullable<Json>
          meta_missing?: NonNullable<Json>
          phase?: string
          requests?: number
          signals_ready_at?: string | null
          started_at?: string
          status?: string
          symbols?: NonNullable<Json>
          symbols_done?: number
          symbols_total?: number
        }
        Update: {
          as_of?: string
          cursor?: number
          error?: string | null
          failed_symbols?: NonNullable<Json>
          finished_at?: string | null
          heartbeat_at?: string
          meta_error?: string | null
          meta_mismatch?: NonNullable<Json>
          meta_missing?: NonNullable<Json>
          phase?: string
          requests?: number
          signals_ready_at?: string | null
          started_at?: string
          status?: string
          symbols?: NonNullable<Json>
          symbols_done?: number
          symbols_total?: number
        }
        Relationships: []
      }
      dual_trend_returns: {
        Row: {
          as_of: string
          computed_at: string
          net: number | null
          ret: number | null
          start_date: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          computed_at?: string
          net?: number | null
          ret?: number | null
          start_date: string
          symbol: string
        }
        Update: {
          as_of?: string
          computed_at?: string
          net?: number | null
          ret?: number | null
          start_date?: string
          symbol?: string
        }
        Relationships: []
      }
      dual_trend_signal_days: {
        Row: {
          as_of: string
          kind: string
          ready_at: string
        }
        ComputedFields: never
        Insert: {
          as_of: string
          kind?: string
          ready_at?: string
        }
        Update: {
          as_of?: string
          kind?: string
          ready_at?: string
        }
        Relationships: []
      }
      dual_trend_signals: {
        Row: {
          as_of: string
          symbol: string
          vals: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          as_of: string
          symbol: string
          vals?: NonNullable<Json>
        }
        Update: {
          as_of?: string
          symbol?: string
          vals?: NonNullable<Json>
        }
        Relationships: []
      }
      dual_trend_symbol_meta: {
        Row: {
          checked_at: string | null
          name: string | null
          name_source: string | null
          source_sector: string | null
          sub_industry: string | null
          sub_source: string | null
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          name?: string | null
          name_source?: string | null
          source_sector?: string | null
          sub_industry?: string | null
          sub_source?: string | null
          symbol: string
          updated_at?: string
        }
        Update: {
          checked_at?: string | null
          name?: string | null
          name_source?: string | null
          source_sector?: string | null
          sub_industry?: string | null
          sub_source?: string | null
          symbol?: string
          updated_at?: string
        }
        Relationships: []
      }
      eurex_oi_history: {
        Row: {
          block_volume: number | null
          created_at: string
          id: string
          market_id: string
          observed_on: string
          oi_change: number | null
          open_interest: number | null
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          block_volume?: number | null
          created_at?: string
          id?: string
          market_id: string
          observed_on: string
          oi_change?: number | null
          open_interest?: number | null
          volume?: number | null
        }
        Update: {
          block_volume?: number | null
          created_at?: string
          id?: string
          market_id?: string
          observed_on?: string
          oi_change?: number | null
          open_interest?: number | null
          volume?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "eurex_oi_history_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_log: {
        Row: {
          finished_at: string | null
          id: string
          message: string | null
          rows_written: number
          source: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          finished_at?: string | null
          id?: string
          message?: string | null
          rows_written?: number
          source: string
          started_at?: string
          status: string
        }
        Update: {
          finished_at?: string | null
          id?: string
          message?: string | null
          rows_written?: number
          source?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      markets: {
        Row: {
          cftc_code: string | null
          contract_size: number | null
          created_at: string
          exchange: string | null
          id: string
          is_active: boolean
          name: string
          news_keywords: string | null
          price_unit: string | null
          sector: Database["public"]["Enums"]["market_sector"]
          symbol: string
          updated_at: string
          yahoo_symbol: string | null
        }
        ComputedFields: never
        Insert: {
          cftc_code?: string | null
          contract_size?: number | null
          created_at?: string
          exchange?: string | null
          id?: string
          is_active?: boolean
          name: string
          news_keywords?: string | null
          price_unit?: string | null
          sector: Database["public"]["Enums"]["market_sector"]
          symbol: string
          updated_at?: string
          yahoo_symbol?: string | null
        }
        Update: {
          cftc_code?: string | null
          contract_size?: number | null
          created_at?: string
          exchange?: string | null
          id?: string
          is_active?: boolean
          name?: string
          news_keywords?: string | null
          price_unit?: string | null
          sector?: Database["public"]["Enums"]["market_sector"]
          symbol?: string
          updated_at?: string
          yahoo_symbol?: string | null
        }
        Relationships: []
      }
      news_events: {
        Row: {
          created_at: string
          divergence_note: string | null
          expected_direction: number | null
          headline: string
          id: string
          is_divergence: boolean
          market_id: string | null
          observed_return_1d: number | null
          published_at: string
          source: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          divergence_note?: string | null
          expected_direction?: number | null
          headline: string
          id?: string
          is_divergence?: boolean
          market_id?: string | null
          observed_return_1d?: number | null
          published_at: string
          source?: string | null
          url?: string | null
        }
        Update: {
          created_at?: string
          divergence_note?: string | null
          expected_direction?: number | null
          headline?: string
          id?: string
          is_divergence?: boolean
          market_id?: string | null
          observed_return_1d?: number | null
          published_at?: string
          source?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "news_events_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      positioning_snapshots: {
        Row: {
          category: Database["public"]["Enums"]["trader_category"]
          id: string
          long_contracts: number
          net_contracts: number | null
          pct_of_oi: number | null
          report_id: string
          short_contracts: number
          spread_contracts: number
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["trader_category"]
          id?: string
          long_contracts?: number
          net_contracts?: never
          pct_of_oi?: number | null
          report_id: string
          short_contracts?: number
          spread_contracts?: number
        }
        Update: {
          category?: Database["public"]["Enums"]["trader_category"]
          id?: string
          long_contracts?: number
          net_contracts?: never
          pct_of_oi?: number | null
          report_id?: string
          short_contracts?: number
          spread_contracts?: number
        }
        Relationships: [
          {
            foreignKeyName: "positioning_snapshots_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "cot_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      price_history: {
        Row: {
          close: number
          id: string
          market_id: string
          observed_on: string
        }
        ComputedFields: never
        Insert: {
          close: number
          id?: string
          market_id: string
          observed_on: string
        }
        Update: {
          close?: number
          id?: string
          market_id?: string
          observed_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_history_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      watchlist: {
        Row: {
          created_at: string
          id: string
          market_id: string
          outseta_person_uid: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          market_id: string
          outseta_person_uid?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          market_id?: string
          outseta_person_uid?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      dashboard_payload_mv: {
        Row: {
          id: number | null
          payload: Json | null
          refreshed_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      ca_add_usage: {
        Args: {
          _credits: number
          _in: number
          _kind: string
          _out: number
          _run_id: string
        }
        Returns: number
      }
      ca_claim_task: {
        Args: Record<PropertyKey, never>
        Returns: {
          anchor_date: string
          attempts: number
          channel_id: string
          channel_name: string
          check_input_tokens: number | null
          check_output_tokens: number | null
          error: string | null
          finished_at: string | null
          id: string
          ideas: Json | null
          input_tokens: number | null
          messages_fetched: number | null
          output_tokens: number | null
          rejected: Json | null
          review: Json | null
          run_id: string | null
          started_at: string | null
          status: string
          tactical_author_excluded: number | null
          tactical_dropped: number | null
          team_excluded: number | null
          tighter_filter: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "community_alpha_tasks"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_asset_cot_series: { Args: { p_market_id: string }; Returns: Json }
      get_asset_price_series: { Args: { p_market_id: string }; Returns: Json }
      get_cot_normalized: {
        Args: { p_lookback?: number; p_market_id: string }
        Returns: Json
      }
      get_dashboard_payload: { Args: Record<PropertyKey, never>; Returns: Json }
      refresh_dashboard_payload: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      market_sector:
        | "Equities"
        | "Rates"
        | "FX"
        | "Energy"
        | "Metals"
        | "Agriculture"
        | "Crypto"
      report_format:
        | "legacy"
        | "disaggregated"
        | "tff"
        | "eurex"
        | "tff_combined"
        | "disaggregated_combined"
      trader_category:
        | "commercial"
        | "non_commercial"
        | "non_reportable"
        | "producer_merchant"
        | "swap_dealer"
        | "managed_money"
        | "other_reportable"
        | "dealer_intermediary"
        | "asset_manager"
        | "leveraged_fund"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      market_sector: [
        "Equities",
        "Rates",
        "FX",
        "Energy",
        "Metals",
        "Agriculture",
        "Crypto",
      ],
      report_format: [
        "legacy",
        "disaggregated",
        "tff",
        "eurex",
        "tff_combined",
        "disaggregated_combined",
      ],
      trader_category: [
        "commercial",
        "non_commercial",
        "non_reportable",
        "producer_merchant",
        "swap_dealer",
        "managed_money",
        "other_reportable",
        "dealer_intermediary",
        "asset_manager",
        "leveraged_fund",
      ],
    },
  },
} as const
