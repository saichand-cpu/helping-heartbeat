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
      ad_events: {
        Row: {
          ad_id: string
          created_at: string
          event_type: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id: string
          created_at?: string
          event_type: string
          id?: string
          user_id?: string | null
        }
        Update: {
          ad_id?: string
          created_at?: string
          event_type?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_events_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "advertisements"
            referencedColumns: ["id"]
          },
        ]
      }
      advertisements: {
        Row: {
          active: boolean
          audience: string | null
          campaign_status: string
          category: string | null
          clicks_count: number
          created_at: string
          description: string
          destination_url: string
          ends_at: string | null
          id: string
          image_url: string | null
          leads_count: number
          location: string | null
          reach_count: number
          starts_at: string | null
          title: string
          updated_at: string
          user_id: string | null
          views_count: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience?: string | null
          campaign_status?: string
          category?: string | null
          clicks_count?: number
          created_at?: string
          description?: string
          destination_url: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          leads_count?: number
          location?: string | null
          reach_count?: number
          starts_at?: string | null
          title: string
          updated_at?: string
          user_id?: string | null
          views_count?: number
        }
        Update: {
          active?: boolean
          audience?: string | null
          campaign_status?: string
          category?: string | null
          clicks_count?: number
          created_at?: string
          description?: string
          destination_url?: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          leads_count?: number
          location?: string | null
          reach_count?: number
          starts_at?: string | null
          title?: string
          updated_at?: string
          user_id?: string | null
          views_count?: number
        }
        Relationships: []
      }
      blocked_users: {
        Row: {
          blocked_user_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_user_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_user_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      bookmarks: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      capsule_proofs: {
        Row: {
          capsule_id: string
          caption: string | null
          created_at: string
          id: string
          image_url: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          capsule_id: string
          caption?: string | null
          created_at?: string
          id?: string
          image_url: string
          owner_id: string
        }
        Update: {
          capsule_id?: string
          caption?: string | null
          created_at?: string
          id?: string
          image_url?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "capsule_proofs_capsule_id_fkey"
            columns: ["capsule_id"]
            isOneToOne: false
            referencedRelation: "time_capsules"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          participant_one_id: string
          participant_two_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_one_id: string
          participant_two_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_one_id?: string
          participant_two_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_participant_one_id_fkey"
            columns: ["participant_one_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_participant_two_id_fkey"
            columns: ["participant_two_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
          id?: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
          id?: string
        }
        Relationships: []
      }
      geocode_cache: {
        Row: {
          created_at: string
          hit: boolean
          last_used_at: string
          lat: number | null
          lng: number | null
          query: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hit?: boolean
          last_used_at?: string
          lat?: number | null
          lng?: number | null
          query: string
        }
        Update: {
          created_at?: string
          hit?: boolean
          last_used_at?: string
          lat?: number | null
          lng?: number | null
          query?: string
        }
        Relationships: []
      }
      grievances: {
        Row: {
          admin_response: string | null
          assigned_to: string | null
          category: string
          contact_email: string | null
          created_at: string
          description: string
          id: string
          ref_code: string
          related_report_id: string | null
          related_user_id: string | null
          resolved_at: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_response?: string | null
          assigned_to?: string | null
          category: string
          contact_email?: string | null
          created_at?: string
          description: string
          id?: string
          ref_code?: string
          related_report_id?: string | null
          related_user_id?: string | null
          resolved_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_response?: string | null
          assigned_to?: string | null
          category?: string
          contact_email?: string | null
          created_at?: string
          description?: string
          id?: string
          ref_code?: string
          related_report_id?: string | null
          related_user_id?: string | null
          resolved_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grievances_related_report_id_fkey"
            columns: ["related_report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      group_event_rsvps: {
        Row: {
          created_at: string
          event_id: string
          response: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          response?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          response?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "group_events"
            referencedColumns: ["id"]
          },
        ]
      }
      group_events: {
        Row: {
          cover_url: string | null
          created_at: string
          description: string | null
          group_id: string
          id: string
          location: string | null
          max_participants: number | null
          organizer_id: string
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          group_id: string
          id?: string
          location?: string | null
          max_participants?: number | null
          organizer_id: string
          starts_at: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          group_id?: string
          id?: string
          location?: string | null
          max_participants?: number | null
          organizer_id?: string
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invites: {
        Row: {
          created_at: string
          group_id: string
          id: string
          invited_user_id: string
          inviter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          invited_user_id: string
          inviter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          invited_user_id?: string
          inviter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          created_at: string
          group_id: string
          id: string
          muted: boolean
          notif_level: string
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          muted?: boolean
          notif_level?: string
          role?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          muted?: boolean
          notif_level?: string
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      group_messages: {
        Row: {
          content: string | null
          created_at: string
          deleted_at: string | null
          group_id: string
          id: string
          media_type: string | null
          media_url: string | null
          pinned: boolean
          reply_to: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          deleted_at?: string | null
          group_id: string
          id?: string
          media_type?: string | null
          media_url?: string | null
          pinned?: boolean
          reply_to?: string | null
          sender_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          deleted_at?: string | null
          group_id?: string
          id?: string
          media_type?: string | null
          media_url?: string | null
          pinned?: boolean
          reply_to?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      group_reads: {
        Row: {
          group_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          group_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_reads_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          avatar_url: string | null
          category: string
          cover_url: string | null
          created_at: string
          created_by: string
          description: string | null
          group_type: string
          id: string
          invite_code: string | null
          location: string | null
          member_media: boolean
          member_posting: boolean
          name: string
          privacy: string
          radius_km: number | null
          rules: string[]
          slug: string | null
          updated_at: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          category?: string
          cover_url?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          group_type?: string
          id?: string
          invite_code?: string | null
          location?: string | null
          member_media?: boolean
          member_posting?: boolean
          name: string
          privacy?: string
          radius_km?: number | null
          rules?: string[]
          slug?: string | null
          updated_at?: string
          verified?: boolean
        }
        Update: {
          avatar_url?: string | null
          category?: string
          cover_url?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          group_type?: string
          id?: string
          invite_code?: string | null
          location?: string | null
          member_media?: boolean
          member_posting?: boolean
          name?: string
          privacy?: string
          radius_km?: number | null
          rules?: string[]
          slug?: string | null
          updated_at?: string
          verified?: boolean
        }
        Relationships: []
      }
      help_requests: {
        Row: {
          budget: number | null
          category: Database["public"]["Enums"]["request_category"]
          created_at: string
          deadline: string | null
          description: string
          helper_id: string | null
          id: string
          image_url: string | null
          location: string | null
          requester_id: string
          status: Database["public"]["Enums"]["request_status"]
          title: string
          updated_at: string
          urgency: Database["public"]["Enums"]["urgency_level"]
        }
        ComputedFields: never
        Insert: {
          budget?: number | null
          category?: Database["public"]["Enums"]["request_category"]
          created_at?: string
          deadline?: string | null
          description: string
          helper_id?: string | null
          id?: string
          image_url?: string | null
          location?: string | null
          requester_id: string
          status?: Database["public"]["Enums"]["request_status"]
          title: string
          updated_at?: string
          urgency?: Database["public"]["Enums"]["urgency_level"]
        }
        Update: {
          budget?: number | null
          category?: Database["public"]["Enums"]["request_category"]
          created_at?: string
          deadline?: string | null
          description?: string
          helper_id?: string | null
          id?: string
          image_url?: string | null
          location?: string | null
          requester_id?: string
          status?: Database["public"]["Enums"]["request_status"]
          title?: string
          updated_at?: string
          urgency?: Database["public"]["Enums"]["urgency_level"]
        }
        Relationships: []
      }
      helper_recommendations: {
        Row: {
          created_at: string
          helper_id: string
          id: string
          reasons: string[]
          request_id: string
          score: number
          signals: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          helper_id: string
          id?: string
          reasons?: string[]
          request_id: string
          score: number
          signals?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          helper_id?: string
          id?: string
          reasons?: string[]
          request_id?: string
          score?: number
          signals?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "helper_recommendations_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "helper_recommendations_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "help_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      humi_action_audit: {
        Row: {
          action_type: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          outcome: string
          request_id: string | null
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          outcome?: string
          request_id?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action_type?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          outcome?: string
          request_id?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "humi_action_audit_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "humi_action_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      humi_action_requests: {
        Row: {
          action_type: string
          created_at: string
          executed_at: string | null
          id: string
          payload: NonNullable<Json>
          requester_id: string
          result: Json | null
          review_note: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          status: string
          target_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          executed_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          requester_id: string
          result?: Json | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: string
          target_id?: string | null
          updated_at?: string
        }
        Update: {
          action_type?: string
          created_at?: string
          executed_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          requester_id?: string
          result?: Json | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: string
          target_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      humi_chat_rate_limits: {
        Row: {
          request_count: number
          updated_at: string
          user_id: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          request_count?: number
          updated_at?: string
          user_id: string
          window_started_at?: string
        }
        Update: {
          request_count?: number
          updated_at?: string
          user_id?: string
          window_started_at?: string
        }
        Relationships: []
      }
      humi_messages: {
        Row: {
          actions: NonNullable<Json>
          attachments: NonNullable<Json>
          content: string
          created_at: string
          id: string
          role: string
          thread_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actions?: NonNullable<Json>
          attachments?: NonNullable<Json>
          content?: string
          created_at?: string
          id?: string
          role: string
          thread_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          actions?: NonNullable<Json>
          attachments?: NonNullable<Json>
          content?: string
          created_at?: string
          id?: string
          role?: string
          thread_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "humi_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "humi_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      humi_threads: {
        Row: {
          agent: string
          created_at: string
          emergency: boolean
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent?: string
          created_at?: string
          emergency?: boolean
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          agent?: string
          created_at?: string
          emergency?: boolean
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          context: string
          created_at: string
          id: string
          policy_type: string
          policy_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          context?: string
          created_at?: string
          id?: string
          policy_type: string
          policy_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          context?: string
          created_at?: string
          id?: string
          policy_type?: string
          policy_version?: string
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read: boolean
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          read?: boolean
          receiver_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read?: boolean
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      mobile_push_tokens: {
        Row: {
          app_version: string | null
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      moderation_actions: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          grievance_id: string | null
          id: string
          reason: string | null
          report_id: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          grievance_id?: string | null
          id?: string
          reason?: string | null
          report_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          grievance_id?: string | null
          id?: string
          reason?: string | null
          report_id?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_grievance_id_fkey"
            columns: ["grievance_id"]
            isOneToOne: false
            referencedRelation: "grievances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_notes: {
        Row: {
          admin_id: string
          created_at: string
          id: string
          note: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          id?: string
          note: string
          target_id: string
          target_type: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          id?: string
          note?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      notification_broadcasts: {
        Row: {
          body: string
          created_at: string
          id: string
          notification_type: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          notification_type?: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          notification_type?: string
          title?: string
        }
        Relationships: []
      }
      notification_prefs: {
        Row: {
          chat_notifications: boolean
          comments: boolean
          created_at: string
          donation_updates: boolean
          email_enabled: boolean
          followers: boolean
          likes: boolean
          marketing_emails: boolean
          mentions: boolean
          product_updates: boolean
          push_enabled: boolean
          request_updates: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_notifications?: boolean
          comments?: boolean
          created_at?: string
          donation_updates?: boolean
          email_enabled?: boolean
          followers?: boolean
          likes?: boolean
          marketing_emails?: boolean
          mentions?: boolean
          product_updates?: boolean
          push_enabled?: boolean
          request_updates?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          chat_notifications?: boolean
          comments?: boolean
          created_at?: string
          donation_updates?: boolean
          email_enabled?: boolean
          followers?: boolean
          likes?: boolean
          marketing_emails?: boolean
          mentions?: boolean
          product_updates?: boolean
          push_enabled?: boolean
          request_updates?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          link?: string | null
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_logs: {
        Row: {
          created_at: string
          event: string
          id: string
          level: string
          message: string | null
          metadata: Json | null
          payment_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          level?: string
          message?: string | null
          metadata?: Json | null
          payment_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          level?: string
          message?: string | null
          metadata?: Json | null
          payment_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_logs_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_settings: {
        Row: {
          account_holder: string | null
          account_number: string | null
          bank_name: string | null
          id: string
          ifsc_code: string | null
          instructions: string | null
          qr_image_url: string | null
          updated_at: string
          upi_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder?: string | null
          account_number?: string | null
          bank_name?: string | null
          id?: string
          ifsc_code?: string | null
          instructions?: string | null
          qr_image_url?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Update: {
          account_holder?: string | null
          account_number?: string | null
          bank_name?: string | null
          id?: string
          ifsc_code?: string | null
          instructions?: string | null
          qr_image_url?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          notes: Json | null
          plan_id: string | null
          plan_name: string
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          razorpay_signature: string | null
          razorpay_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          notes?: Json | null
          plan_id?: string | null
          plan_name: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_signature?: string | null
          razorpay_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          notes?: Json | null
          plan_id?: string | null
          plan_name?: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          razorpay_signature?: string | null
          razorpay_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "premium_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_versions: {
        Row: {
          active: boolean
          created_at: string
          effective_date: string
          id: string
          policy_type: string
          summary: string | null
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          effective_date?: string
          id?: string
          policy_type: string
          summary?: string | null
          updated_at?: string
          version: string
        }
        Update: {
          active?: boolean
          created_at?: string
          effective_date?: string
          id?: string
          policy_type?: string
          summary?: string | null
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      poll_votes: {
        Row: {
          created_at: string
          option_index: number
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_index: number
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option_index?: number
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          parent_id: string | null
          pinned: boolean
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          parent_id?: string | null
          pinned?: boolean
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          pinned?: boolean
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          event_at: string | null
          group_id: string | null
          hashtags: string[]
          id: string
          image_url: string | null
          is_announcement: boolean
          location: string | null
          media: NonNullable<Json>
          mentions: string[]
          pinned: boolean
          poll: Json | null
          post_type: string
          resolved: boolean
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          event_at?: string | null
          group_id?: string | null
          hashtags?: string[]
          id?: string
          image_url?: string | null
          is_announcement?: boolean
          location?: string | null
          media?: NonNullable<Json>
          mentions?: string[]
          pinned?: boolean
          poll?: Json | null
          post_type?: string
          resolved?: boolean
          updated_at?: string
          visibility?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          event_at?: string | null
          group_id?: string | null
          hashtags?: string[]
          id?: string
          image_url?: string | null
          is_announcement?: boolean
          location?: string | null
          media?: NonNullable<Json>
          mentions?: string[]
          pinned?: boolean
          poll?: Json | null
          post_type?: string
          resolved?: boolean
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      premium_plans: {
        Row: {
          created_at: string
          currency: string
          features: NonNullable<Json>
          id: string
          interval: string
          is_active: boolean
          name: string
          price_cents: number
          razorpay_plan_id: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          features?: NonNullable<Json>
          id?: string
          interval?: string
          is_active?: boolean
          name: string
          price_cents: number
          razorpay_plan_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          features?: NonNullable<Json>
          id?: string
          interval?: string
          is_active?: boolean
          name?: string
          price_cents?: number
          razorpay_plan_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      profile_contacts: {
        Row: {
          created_at: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_privacy: {
        Row: {
          allow_profile_indexing: boolean
          created_at: string
          profile_visibility: string
          show_activity_status: boolean
          show_last_seen: boolean
          show_online_status: boolean
          updated_at: string
          user_id: string
          who_can_message: string
          who_can_view_email: string
          who_can_view_followers: string
          who_can_view_following: string
          who_can_view_phone: string
        }
        ComputedFields: never
        Insert: {
          allow_profile_indexing?: boolean
          created_at?: string
          profile_visibility?: string
          show_activity_status?: boolean
          show_last_seen?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id: string
          who_can_message?: string
          who_can_view_email?: string
          who_can_view_followers?: string
          who_can_view_following?: string
          who_can_view_phone?: string
        }
        Update: {
          allow_profile_indexing?: boolean
          created_at?: string
          profile_visibility?: string
          show_activity_status?: boolean
          show_last_seen?: boolean
          show_online_status?: boolean
          updated_at?: string
          user_id?: string
          who_can_message?: string
          who_can_view_email?: string
          who_can_view_followers?: string
          who_can_view_following?: string
          who_can_view_phone?: string
        }
        Relationships: []
      }
      profile_private: {
        Row: {
          address: string | null
          created_at: string
          date_of_birth: string | null
          emergency_contact: string | null
          gender: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          emergency_contact?: string | null
          gender?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          emergency_contact?: string | null
          gender?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: string
          availability: string | null
          avatar_url: string | null
          bio: string | null
          categories: string[] | null
          city: string | null
          cofounder_pitch: string | null
          country: string | null
          cover_url: string | null
          created_at: string
          deactivated_at: string | null
          full_name: string
          fundraising_link: string | null
          id: string
          incognito: boolean
          interests: string[] | null
          karma_points: number
          languages: string[] | null
          last_seen_at: string | null
          location: string | null
          onboarded: boolean
          operational_hours: string | null
          org_type: string | null
          preferred_language: string | null
          premium_tier: string | null
          premium_until: string | null
          profession: string | null
          role: Database["public"]["Enums"]["user_role"]
          search_radius: number | null
          seeking_cofounder: boolean
          skills: string[] | null
          state: string | null
          suspended: boolean
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
          username: string | null
          verified: boolean
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          availability?: string | null
          avatar_url?: string | null
          bio?: string | null
          categories?: string[] | null
          city?: string | null
          cofounder_pitch?: string | null
          country?: string | null
          cover_url?: string | null
          created_at?: string
          deactivated_at?: string | null
          full_name?: string
          fundraising_link?: string | null
          id: string
          incognito?: boolean
          interests?: string[] | null
          karma_points?: number
          languages?: string[] | null
          last_seen_at?: string | null
          location?: string | null
          onboarded?: boolean
          operational_hours?: string | null
          org_type?: string | null
          preferred_language?: string | null
          premium_tier?: string | null
          premium_until?: string | null
          profession?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          search_radius?: number | null
          seeking_cofounder?: boolean
          skills?: string[] | null
          state?: string | null
          suspended?: boolean
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
          username?: string | null
          verified?: boolean
          website_url?: string | null
        }
        Update: {
          account_type?: string
          availability?: string | null
          avatar_url?: string | null
          bio?: string | null
          categories?: string[] | null
          city?: string | null
          cofounder_pitch?: string | null
          country?: string | null
          cover_url?: string | null
          created_at?: string
          deactivated_at?: string | null
          full_name?: string
          fundraising_link?: string | null
          id?: string
          incognito?: boolean
          interests?: string[] | null
          karma_points?: number
          languages?: string[] | null
          last_seen_at?: string | null
          location?: string | null
          onboarded?: boolean
          operational_hours?: string | null
          org_type?: string | null
          preferred_language?: string | null
          premium_tier?: string | null
          premium_until?: string | null
          profession?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          search_radius?: number | null
          seeking_cofounder?: boolean
          skills?: string[] | null
          state?: string | null
          suspended?: boolean
          suspended_at?: string | null
          suspended_reason?: string | null
          updated_at?: string
          username?: string | null
          verified?: boolean
          website_url?: string | null
        }
        Relationships: []
      }
      razorpay_webhook_events: {
        Row: {
          attempt_count: number
          event_id: string
          event_name: string
          last_error: string | null
          payload_hash: string
          processed_at: string | null
          received_at: string
          status: string
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          event_id: string
          event_name: string
          last_error?: string | null
          payload_hash: string
          processed_at?: string | null
          received_at?: string
          status?: string
          subscription_id?: string | null
        }
        Update: {
          attempt_count?: number
          event_id?: string
          event_name?: string
          last_error?: string | null
          payload_hash?: string
          processed_at?: string | null
          received_at?: string
          status?: string
          subscription_id?: string | null
        }
        Relationships: []
      }
      refunds: {
        Row: {
          amount: number
          created_at: string
          id: string
          payment_id: string
          processed_by: string | null
          razorpay_refund_id: string | null
          reason: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          payment_id: string
          processed_by?: string | null
          razorpay_refund_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          payment_id?: string
          processed_by?: string | null
          razorpay_refund_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          category: string
          content_excerpt: string | null
          content_id: string | null
          content_type: string
          created_at: string
          description: string | null
          id: string
          reason: string
          ref_code: string
          reported_user_id: string
          reporter_id: string
          resolved_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content_excerpt?: string | null
          content_id?: string | null
          content_type?: string
          created_at?: string
          description?: string | null
          id?: string
          reason: string
          ref_code?: string
          reported_user_id: string
          reporter_id: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          content_excerpt?: string | null
          content_id?: string | null
          content_type?: string
          created_at?: string
          description?: string | null
          id?: string
          reason?: string
          ref_code?: string
          reported_user_id?: string
          reporter_id?: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      request_offers: {
        Row: {
          created_at: string
          helper_id: string
          id: string
          message: string | null
          request_id: string
          status: Database["public"]["Enums"]["offer_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          helper_id: string
          id?: string
          message?: string | null
          request_id: string
          status?: Database["public"]["Enums"]["offer_status"]
        }
        Update: {
          created_at?: string
          helper_id?: string
          id?: string
          message?: string | null
          request_id?: string
          status?: Database["public"]["Enums"]["offer_status"]
        }
        Relationships: [
          {
            foreignKeyName: "request_offers_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "help_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          rating: number
          request_id: string | null
          reviewee_id: string
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          request_id?: string | null
          reviewee_id: string
          reviewer_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          request_id?: string | null
          reviewee_id?: string
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "help_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      storefront_items: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          link_url: string | null
          owner_id: string
          price_cents: number
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          link_url?: string | null
          owner_id: string
          price_cents?: number
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          link_url?: string | null
          owner_id?: string
          price_cents?: number
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      stories: {
        Row: {
          author_id: string
          background: string | null
          caption: string | null
          created_at: string
          expires_at: string
          group_id: string | null
          id: string
          kind: string
          media_type: string
          media_url: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          background?: string | null
          caption?: string | null
          created_at?: string
          expires_at?: string
          group_id?: string | null
          id?: string
          kind?: string
          media_type?: string
          media_url: string
        }
        Update: {
          author_id?: string
          background?: string | null
          caption?: string | null
          created_at?: string
          expires_at?: string
          group_id?: string | null
          id?: string
          kind?: string
          media_type?: string
          media_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "stories_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      story_reactions: {
        Row: {
          created_at: string
          emoji: string
          story_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_reactions_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_views: {
        Row: {
          created_at: string
          story_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          story_id: string
          viewer_id: string
        }
        Update: {
          created_at?: string
          story_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_views_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          cancelled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          expires_at: string
          id: string
          payment_id: string | null
          plan_id: string | null
          plan_name: string
          razorpay_subscription_id: string | null
          started_at: string
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          expires_at: string
          id?: string
          payment_id?: string | null
          plan_id?: string | null
          plan_name: string
          razorpay_subscription_id?: string | null
          started_at?: string
          status?: string
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          expires_at?: string
          id?: string
          payment_id?: string | null
          plan_id?: string | null
          plan_name?: string
          razorpay_subscription_id?: string | null
          started_at?: string
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "premium_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      support_config: {
        Row: {
          business_address: string | null
          business_name: string | null
          business_phone: string | null
          grievance_email: string | null
          grievance_officer_name: string | null
          id: string
          legal_email: string | null
          notes: string | null
          refund_window_days: number
          support_email: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_address?: string | null
          business_name?: string | null
          business_phone?: string | null
          grievance_email?: string | null
          grievance_officer_name?: string | null
          id?: string
          legal_email?: string | null
          notes?: string | null
          refund_window_days?: number
          support_email?: string | null
          updated_at?: string
        }
        Update: {
          business_address?: string | null
          business_name?: string | null
          business_phone?: string | null
          grievance_email?: string | null
          grievance_officer_name?: string | null
          id?: string
          legal_email?: string | null
          notes?: string | null
          refund_window_days?: number
          support_email?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          bio: string | null
          created_at: string
          id: string
          image_url: string | null
          name: string
          role_title: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          name: string
          role_title: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          name?: string
          role_title?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      time_capsules: {
        Row: {
          collected_karma: number
          created_at: string
          description: string
          goal_karma: number
          id: string
          media: NonNullable<Json>
          owner_id: string
          title: string
          unlocked_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collected_karma?: number
          created_at?: string
          description?: string
          goal_karma: number
          id?: string
          media?: NonNullable<Json>
          owner_id: string
          title: string
          unlocked_at?: string | null
          updated_at?: string
        }
        Update: {
          collected_karma?: number
          created_at?: string
          description?: string
          goal_karma?: number
          id?: string
          media?: NonNullable<Json>
          owner_id?: string
          title?: string
          unlocked_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string
          status: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id: string
          status?: string
          target_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          target_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_requests: {
        Row: {
          admin_notes: string | null
          contact_name: string | null
          contact_phone: string | null
          country: string | null
          created_at: string
          document_url: string | null
          id: string
          kind: string
          notes: string | null
          organization_name: string | null
          registration_number: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          document_url?: string | null
          id?: string
          kind: string
          notes?: string | null
          organization_name?: string | null
          registration_number?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
          website_url?: string | null
        }
        Update: {
          admin_notes?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          document_url?: string | null
          id?: string
          kind?: string
          notes?: string | null
          organization_name?: string | null
          registration_number?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          website_url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_premium: {
        Args: { _plan_id: string }
        Returns: {
          account_type: string
          availability: string | null
          avatar_url: string | null
          bio: string | null
          categories: string[] | null
          city: string | null
          cofounder_pitch: string | null
          country: string | null
          cover_url: string | null
          created_at: string
          deactivated_at: string | null
          full_name: string
          fundraising_link: string | null
          id: string
          incognito: boolean
          interests: string[] | null
          karma_points: number
          languages: string[] | null
          last_seen_at: string | null
          location: string | null
          onboarded: boolean
          operational_hours: string | null
          org_type: string | null
          preferred_language: string | null
          premium_tier: string | null
          premium_until: string | null
          profession: string | null
          role: Database["public"]["Enums"]["user_role"]
          search_radius: number | null
          seeking_cofounder: boolean
          skills: string[] | null
          state: string | null
          suspended: boolean
          suspended_at: string | null
          suspended_reason: string | null
          updated_at: string
          username: string | null
          verified: boolean
          website_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_razorpay_webhook_event: {
        Args: {
          _event_id: string
          _event_name: string
          _payload_hash: string
          _subscription_id: string
        }
        Returns: boolean
      }
      consume_humi_chat_request: {
        Args: Record<PropertyKey, never>
        Returns: {
          allowed: boolean
          retry_after_seconds: number
        }[]
      }
      contribute_to_capsule: {
        Args: { _amount: number; _capsule_id: string }
        Returns: {
          collected_karma: number
          created_at: string
          description: string
          goal_karma: number
          id: string
          media: NonNullable<Json>
          owner_id: string
          title: string
          unlocked_at: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "time_capsules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      gen_ref_code: { Args: { _prefix: string }; Returns: string }
      moderate_reported_user: {
        Args: {
          _reason?: string
          _report_id: string
          _suspend: boolean
          _target_user_id: string
        }
        Returns: boolean
      }
      register_mobile_push_token: {
        Args: { _app_version?: string; _platform: string; _token: string }
        Returns: boolean
      }
      respond_to_help_offer: {
        Args: { p_decision: string; p_offer_id: string }
        Returns: Json
      }
      review_organization_verification: {
        Args: { _admin_notes?: string; _decision: string; _request_id: string }
        Returns: {
          admin_notes: string | null
          contact_name: string | null
          contact_phone: string | null
          country: string | null
          created_at: string
          document_url: string | null
          id: string
          kind: string
          notes: string | null
          organization_name: string | null
          registration_number: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
          website_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "verification_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "user"
      offer_status: "pending" | "accepted" | "declined" | "withdrawn"
      request_category:
        | "education"
        | "medical"
        | "food"
        | "transport"
        | "technology"
        | "elder_care"
        | "child_care"
        | "jobs"
        | "donations"
        | "emergency"
        | "other"
      request_status: "open" | "accepted" | "completed" | "cancelled"
      urgency_level: "low" | "normal" | "high" | "emergency"
      user_role: "seeker" | "helper" | "both"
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
      app_role: ["admin", "user"],
      offer_status: ["pending", "accepted", "declined", "withdrawn"],
      request_category: [
        "education",
        "medical",
        "food",
        "transport",
        "technology",
        "elder_care",
        "child_care",
        "jobs",
        "donations",
        "emergency",
        "other",
      ],
      request_status: ["open", "accepted", "completed", "cancelled"],
      urgency_level: ["low", "normal", "high", "emergency"],
      user_role: ["seeker", "helper", "both"],
    },
  },
} as const
