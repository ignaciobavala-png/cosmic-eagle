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
      article_shares: {
        Row: {
          article_id: string
          token: string
          created_at: string
          created_by: string | null
        }
        Insert: {
          article_id: string
          token?: string
          created_at?: string
          created_by?: string | null
        }
        Update: {
          article_id?: string
          token?: string
          created_at?: string
          created_by?: string | null
        }
        Relationships: []
      }
      ai_agent_log: {
        Row: {
          id: number
          user_id: string | null
          conversation_id: string | null
          kind: string
          tool: string
          args: Json
          rows_returned: number | null
          error: string | null
          input_tokens: number | null
          output_tokens: number | null
          created_at: string
        }
        Insert: {
          id?: number
          user_id?: string | null
          conversation_id?: string | null
          kind: string
          tool: string
          args?: Json
          rows_returned?: number | null
          error?: string | null
          input_tokens?: number | null
          output_tokens?: number | null
          created_at?: string
        }
        Update: {
          id?: number
          user_id?: string | null
          conversation_id?: string | null
          kind?: string
          tool?: string
          args?: Json
          rows_returned?: number | null
          error?: string | null
          input_tokens?: number | null
          output_tokens?: number | null
          created_at?: string
        }
        Relationships: []
      }
      ai_memories: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
        }
        Relationships: []
      }
      ai_conversations: {
        Row: {
          id: string
          user_id: string
          title: string
          page: string | null
          messages: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          user_id: string
          title?: string
          page?: string | null
          messages?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          title?: string
          page?: string | null
          messages?: Json
          updated_at?: string
        }
        Relationships: []
      }
      materiales: {
        Row: {
          id: string
          title: string
          html: string
          share_token: string | null
          created_at: string
          updated_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          title: string
          html: string
          share_token?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          title?: string
          html?: string
          share_token?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Relationships: []
      }
      access_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          label: string | null
          level: Database["public"]["Enums"]["content_access_level"]
          max_uses: number | null
          trip_id: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          level?: Database["public"]["Enums"]["content_access_level"]
          max_uses?: number | null
          trip_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label?: string | null
          level?: Database["public"]["Enums"]["content_access_level"]
          max_uses?: number | null
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "access_codes_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notifications: {
        Row: {
          application_id: string | null
          body: string | null
          created_at: string
          href: string | null
          id: string
          kind: Database["public"]["Enums"]["admin_notification_kind"]
          read_at: string | null
          read_by: string | null
          title: string
          trip_id: string | null
        }
        Insert: {
          application_id?: string | null
          body?: string | null
          created_at?: string
          href?: string | null
          id?: string
          kind: Database["public"]["Enums"]["admin_notification_kind"]
          read_at?: string | null
          read_by?: string | null
          title: string
          trip_id?: string | null
        }
        Update: {
          application_id?: string | null
          body?: string | null
          created_at?: string
          href?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["admin_notification_kind"]
          read_at?: string | null
          read_by?: string | null
          title?: string
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_notifications_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_notifications_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "my_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_notifications_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          amount_paid: number
          discount_amount: number
          discount_code_id: string | null
          comment: string | null
          created_at: string
          current_medication: boolean
          current_medication_detail: string | null
          email: string
          full_name: string
          id: string
          locale: string
          mental_health_treatment: boolean
          mental_health_treatment_detail: string | null
          paid_at: string | null
          payment_reference: string | null
          payment_status: Database["public"]["Enums"]["payment_status"]
          phone: string | null
          previous_ceremonies: number
          residence_country: string
          reviewed_at: string | null
          reviewed_by: string | null
          serious_illness: boolean
          serious_illness_detail: string | null
          status: Database["public"]["Enums"]["application_status"]
          theme: string | null
          trip_id: string
          user_id: string
        }
        Insert: {
          amount_paid?: number
          discount_amount?: number
          discount_code_id?: string | null
          comment?: string | null
          created_at?: string
          current_medication: boolean
          current_medication_detail?: string | null
          email: string
          full_name: string
          id?: string
          locale?: string
          mental_health_treatment: boolean
          mental_health_treatment_detail?: string | null
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          phone?: string | null
          previous_ceremonies?: number
          residence_country: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          serious_illness: boolean
          serious_illness_detail?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          theme?: string | null
          trip_id: string
          user_id: string
        }
        Update: {
          amount_paid?: number
          discount_amount?: number
          discount_code_id?: string | null
          comment?: string | null
          created_at?: string
          current_medication?: boolean
          current_medication_detail?: string | null
          email?: string
          full_name?: string
          id?: string
          locale?: string
          mental_health_treatment?: boolean
          mental_health_treatment_detail?: string | null
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          phone?: string | null
          previous_ceremonies?: number
          residence_country?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          serious_illness?: boolean
          serious_illness_detail?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          theme?: string | null
          trip_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          access_level: Database["public"]["Enums"]["content_access_level"]
          audio_url: string | null
          audio_url_en: string | null
          body: string
          body_en: string | null
          body_format: string
          category: Database["public"]["Enums"]["article_category"]
          cover_url: string | null
          created_at: string
          excerpt: string | null
          excerpt_en: string | null
          id: string
          published_at: string | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["article_status"]
          title: string
          title_en: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          access_level?: Database["public"]["Enums"]["content_access_level"]
          audio_url?: string | null
          audio_url_en?: string | null
          body: string
          body_en?: string | null
          body_format?: string
          category?: Database["public"]["Enums"]["article_category"]
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          excerpt_en?: string | null
          id?: string
          published_at?: string | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["article_status"]
          title: string
          title_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          access_level?: Database["public"]["Enums"]["content_access_level"]
          audio_url?: string | null
          audio_url_en?: string | null
          body?: string
          body_en?: string | null
          body_format?: string
          category?: Database["public"]["Enums"]["article_category"]
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          excerpt_en?: string | null
          id?: string
          published_at?: string | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["article_status"]
          title?: string
          title_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      consents: {
        Row: {
          application_id: string
          confirmations: Json
          consent_version: string
          created_at: string
          date: string
          digital_signature: string
          id: string
          trip_id: string
          user_id: string
        }
        Insert: {
          application_id: string
          confirmations: Json
          consent_version: string
          created_at?: string
          date?: string
          digital_signature: string
          id?: string
          trip_id: string
          user_id: string
        }
        Update: {
          application_id?: string
          confirmations?: Json
          consent_version?: string
          created_at?: string
          date?: string
          digital_signature?: string
          id?: string
          trip_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "my_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consents_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      content_grants: {
        Row: {
          access_code_id: string | null
          application_id: string | null
          expires_at: string | null
          granted_at: string
          granted_by: string | null
          id: string
          level: Database["public"]["Enums"]["content_access_level"]
          note: string | null
          revoked_at: string | null
          user_id: string
        }
        Insert: {
          access_code_id?: string | null
          application_id?: string | null
          expires_at?: string | null
          granted_at?: string
          granted_by?: string | null
          id?: string
          level?: Database["public"]["Enums"]["content_access_level"]
          note?: string | null
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          access_code_id?: string | null
          application_id?: string | null
          expires_at?: string | null
          granted_at?: string
          granted_by?: string | null
          id?: string
          level?: Database["public"]["Enums"]["content_access_level"]
          note?: string | null
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_grants_access_code_id_fkey"
            columns: ["access_code_id"]
            isOneToOne: false
            referencedRelation: "access_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_grants_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_grants_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "my_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_on: string | null
          id: string
          is_active: boolean
          kind: string
          max_uses: number | null
          note: string | null
          trip_id: string | null
          user_id: string | null
          uses: number
          value: number
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          id?: string
          is_active?: boolean
          kind: string
          max_uses?: number | null
          note?: string | null
          trip_id?: string | null
          user_id?: string | null
          uses?: number
          value: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          max_uses?: number | null
          note?: string | null
          trip_id?: string | null
          user_id?: string | null
          uses?: number
          value?: number
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          field_key: string
          template_key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        Insert: {
          field_key: string
          template_key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          field_key?: string
          template_key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      event_reminders: {
        Row: {
          body: string
          body_en: string | null
          days_before: number
          enabled: boolean
          slot: number
          subject: string
          subject_en: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          body: string
          body_en?: string | null
          days_before: number
          enabled?: boolean
          slot: number
          subject: string
          subject_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          body_en?: string | null
          days_before?: number
          enabled?: boolean
          slot?: number
          subject?: string
          subject_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: string
          answer_en: string | null
          created_at: string
          group_label: string | null
          id: string
          is_published: boolean
          placement: Database["public"]["Enums"]["faq_placement"]
          question: string
          question_en: string | null
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          answer: string
          answer_en?: string | null
          created_at?: string
          group_label?: string | null
          id?: string
          is_published?: boolean
          placement: Database["public"]["Enums"]["faq_placement"]
          question: string
          question_en?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          answer?: string
          answer_en?: string | null
          created_at?: string
          group_label?: string | null
          id?: string
          is_published?: boolean
          placement?: Database["public"]["Enums"]["faq_placement"]
          question?: string
          question_en?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      health_form_first_time: {
        Row: {
          age: number
          allergies: boolean
          allergies_detail: string | null
          application_id: string
          comment: string | null
          country: string
          created_at: string
          fears: boolean
          fears_detail: string | null
          first_time_plants: boolean
          has_themes: boolean
          health_condition: boolean
          health_condition_detail: string | null
          height: string
          id: string
          occupation: string
          plants_detail: string | null
          spiritual_practice: boolean
          spiritual_practice_detail: string | null
          stress_anxiety: boolean
          stress_anxiety_detail: string | null
          substance_use: boolean
          substance_use_detail: string | null
          themes_detail: string | null
          trauma: boolean
          trauma_detail: string | null
          weight: string
        }
        Insert: {
          age: number
          allergies: boolean
          allergies_detail?: string | null
          application_id: string
          comment?: string | null
          country: string
          created_at?: string
          fears: boolean
          fears_detail?: string | null
          first_time_plants: boolean
          has_themes: boolean
          health_condition: boolean
          health_condition_detail?: string | null
          height: string
          id?: string
          occupation: string
          plants_detail?: string | null
          spiritual_practice: boolean
          spiritual_practice_detail?: string | null
          stress_anxiety: boolean
          stress_anxiety_detail?: string | null
          substance_use: boolean
          substance_use_detail?: string | null
          themes_detail?: string | null
          trauma: boolean
          trauma_detail?: string | null
          weight: string
        }
        Update: {
          age?: number
          allergies?: boolean
          allergies_detail?: string | null
          application_id?: string
          comment?: string | null
          country?: string
          created_at?: string
          fears?: boolean
          fears_detail?: string | null
          first_time_plants?: boolean
          has_themes?: boolean
          health_condition?: boolean
          health_condition_detail?: string | null
          height?: string
          id?: string
          occupation?: string
          plants_detail?: string | null
          spiritual_practice?: boolean
          spiritual_practice_detail?: string | null
          stress_anxiety?: boolean
          stress_anxiety_detail?: string | null
          substance_use?: boolean
          substance_use_detail?: string | null
          themes_detail?: string | null
          trauma?: boolean
          trauma_detail?: string | null
          weight?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_form_first_time_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_form_first_time_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "my_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_documents: {
        Row: {
          body: string
          body_en: string | null
          is_provisional: boolean
          slug: string
          title: string
          title_en: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          body: string
          body_en?: string | null
          is_provisional?: boolean
          slug: string
          title: string
          title_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          body_en?: string | null
          is_provisional?: boolean
          slug?: string
          title?: string
          title_en?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          audience: string | null
          audience_en: string | null
          currency: string | null
          id: string
          instructions: string
          instructions_en: string | null
          is_active: boolean
          label: string
          label_en: string | null
          link_url: string | null
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          audience?: string | null
          audience_en?: string | null
          currency?: string | null
          id?: string
          instructions: string
          instructions_en?: string | null
          is_active?: boolean
          label: string
          label_en?: string | null
          link_url?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience?: string | null
          audience_en?: string | null
          currency?: string | null
          id?: string
          instructions?: string
          instructions_en?: string | null
          is_active?: boolean
          label?: string
          label_en?: string | null
          link_url?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      payment_proofs: {
        Row: {
          application_id: string
          created_at: string
          id: string
          note: string | null
          storage_path: string
        }
        Insert: {
          application_id: string
          created_at?: string
          id?: string
          note?: string | null
          storage_path: string
        }
        Update: {
          application_id?: string
          created_at?: string
          id?: string
          note?: string | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_proofs_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "my_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          country: string | null
          created_at: string
          email: string | null
          full_name: string | null
          gender: string | null
          id: string
          is_admin: boolean
          phone: string | null
          prior_experience: string | null
          profession: string | null
          profile_completed_at: string | null
          referral_source: string | null
          referred_by: string | null
          social_url: string | null
          spiritual_practices: string | null
        }
        Insert: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id: string
          is_admin?: boolean
          phone?: string | null
          prior_experience?: string | null
          profession?: string | null
          profile_completed_at?: string | null
          referral_source?: string | null
          referred_by?: string | null
          social_url?: string | null
          spiritual_practices?: string | null
        }
        Update: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          is_admin?: boolean
          phone?: string | null
          prior_experience?: string | null
          profession?: string | null
          profile_completed_at?: string | null
          referral_source?: string | null
          referred_by?: string | null
          social_url?: string | null
          spiritual_practices?: string | null
        }
        Relationships: []
      }
      scheduled_email_log: {
        Row: {
          application_id: string
          error: string | null
          id: string
          kind: Database["public"]["Enums"]["scheduled_email_kind"]
          ok: boolean
          sent_at: string
        }
        Insert: {
          application_id: string
          error?: string | null
          id?: string
          kind: Database["public"]["Enums"]["scheduled_email_kind"]
          ok?: boolean
          sent_at?: string
        }
        Update: {
          application_id?: string
          error?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["scheduled_email_kind"]
          ok?: boolean
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_email_log_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_email_log_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "my_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      site_content: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      survey_invites: {
        Row: {
          application_id: string
          created_at: string
          locale: string
          token: string
          trip_id: string
          used_at: string | null
        }
        Insert: {
          application_id: string
          created_at?: string
          locale?: string
          token: string
          trip_id: string
          used_at?: string | null
        }
        Update: {
          application_id?: string
          created_at?: string
          locale?: string
          token?: string
          trip_id?: string
          used_at?: string | null
        }
        Relationships: []
      }
      survey_responses: {
        Row: {
          comment: string | null
          created_at: string
          first_time: boolean
          id: string
          improvements: string[]
          intentions: number | null
          locale: string
          recommend: boolean
          safety: number
          satisfaction: number
          trip_id: string | null
        }
        Insert: {
          comment?: string | null
          created_at?: string
          first_time: boolean
          id?: string
          improvements?: string[]
          intentions?: number | null
          locale?: string
          recommend: boolean
          safety: number
          satisfaction: number
          trip_id?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          first_time?: boolean
          id?: string
          improvements?: string[]
          intentions?: number | null
          locale?: string
          recommend?: boolean
          safety?: number
          satisfaction?: number
          trip_id?: string | null
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          author_location: string | null
          author_location_en: string | null
          body: string | null
          body_en: string | null
          author_name: string
          created_at: string
          id: string
          is_published: boolean
          placement: Database["public"]["Enums"]["testimonial_placement"]
          quote: string
          quote_en: string | null
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          author_location?: string | null
          author_location_en?: string | null
          body?: string | null
          body_en?: string | null
          author_name: string
          created_at?: string
          id?: string
          is_published?: boolean
          placement: Database["public"]["Enums"]["testimonial_placement"]
          quote: string
          quote_en?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          author_location?: string | null
          author_location_en?: string | null
          body?: string | null
          body_en?: string | null
          author_name?: string
          created_at?: string
          id?: string
          is_published?: boolean
          placement?: Database["public"]["Enums"]["testimonial_placement"]
          quote?: string
          quote_en?: string | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      trips: {
        Row: {
          capacity: number
          address: string | null
          area: string | null
          arrival_notes: string | null
          arrival_notes_en: string | null
          category: Database["public"]["Enums"]["trip_category"]
          city: string
          country: string
          currency: string
          end_time: string | null
          includes: string | null
          includes_en: string | null
          gallery: string[]
          room_options: Json
          map_url: string | null
          packing_list: string | null
          packing_list_en: string | null
          start_time: string | null
          venue_type: string | null
          venue_type_en: string | null
          created_at: string
          deposit_amount: number | null
          description: string | null
          description_en: string | null
          end_date: string
          id: string
          image_url: string | null
          location: string | null
          payment_url: string | null
          price: number
          schedule: Json
          start_date: string
          status: Database["public"]["Enums"]["trip_status"]
          terms: string | null
          terms_en: string | null
          title: string
          title_en: string | null
          type: Database["public"]["Enums"]["trip_type"]
        }
        Insert: {
          capacity: number
          address?: string | null
          area?: string | null
          arrival_notes?: string | null
          arrival_notes_en?: string | null
          category?: Database["public"]["Enums"]["trip_category"]
          city: string
          country: string
          currency?: string
          end_time?: string | null
          includes?: string | null
          includes_en?: string | null
          gallery?: string[]
          room_options?: Json
          map_url?: string | null
          packing_list?: string | null
          packing_list_en?: string | null
          start_time?: string | null
          venue_type?: string | null
          venue_type_en?: string | null
          created_at?: string
          deposit_amount?: number | null
          description?: string | null
          description_en?: string | null
          end_date: string
          id?: string
          image_url?: string | null
          location?: never
          payment_url?: string | null
          price?: number
          schedule?: Json
          start_date: string
          status?: Database["public"]["Enums"]["trip_status"]
          terms?: string | null
          terms_en?: string | null
          title: string
          title_en?: string | null
          type?: Database["public"]["Enums"]["trip_type"]
        }
        Update: {
          capacity?: number
          address?: string | null
          area?: string | null
          arrival_notes?: string | null
          arrival_notes_en?: string | null
          category?: Database["public"]["Enums"]["trip_category"]
          city?: string
          country?: string
          currency?: string
          end_time?: string | null
          includes?: string | null
          includes_en?: string | null
          gallery?: string[]
          room_options?: Json
          map_url?: string | null
          packing_list?: string | null
          packing_list_en?: string | null
          start_time?: string | null
          venue_type?: string | null
          venue_type_en?: string | null
          created_at?: string
          deposit_amount?: number | null
          description?: string | null
          description_en?: string | null
          end_date?: string
          id?: string
          image_url?: string | null
          location?: never
          payment_url?: string | null
          price?: number
          schedule?: Json
          start_date?: string
          status?: Database["public"]["Enums"]["trip_status"]
          terms?: string | null
          terms_en?: string | null
          title?: string
          title_en?: string | null
          type?: Database["public"]["Enums"]["trip_type"]
        }
        Relationships: []
      }
    }
    Views: {
      articles_public: {
        Row: {
          access_level: Database["public"]["Enums"]["content_access_level"] | null
          category: Database["public"]["Enums"]["article_category"] | null
          cover_url: string | null
          excerpt: string | null
          excerpt_en: string | null
          id: string | null
          published_at: string | null
          slug: string | null
          sort_order: number | null
          title: string | null
          title_en: string | null
        }
        Relationships: []
      }
      my_applications: {
        Row: {
          amount_paid: number | null
          discount_amount: number | null
          consent_submitted: boolean | null
          created_at: string | null
          health_form_submitted: boolean | null
          id: string | null
          is_first_time: boolean | null
          payment_proof_at: string | null
          payment_proof_submitted: boolean | null
          payment_status: Database["public"]["Enums"]["payment_status"] | null
          reviewed_at: string | null
          status: Database["public"]["Enums"]["application_status"] | null
          transfer_notified_at: string | null
          trip_id: string | null
        }
        Insert: {
          amount_paid?: number | null
          discount_amount?: number | null
          consent_submitted?: never
          created_at?: string | null
          health_form_submitted?: never
          id?: string | null
          is_first_time?: never
          payment_proof_at?: never
          payment_proof_submitted?: never
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["application_status"] | null
          transfer_notified_at?: string | null
          trip_id?: string | null
        }
        Update: {
          amount_paid?: number | null
          discount_amount?: number | null
          consent_submitted?: never
          created_at?: string | null
          health_form_submitted?: never
          id?: string | null
          is_first_time?: never
          payment_proof_at?: never
          payment_proof_submitted?: never
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["application_status"] | null
          transfer_notified_at?: string | null
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      check_discount_code: {
        Args: { p_code: string; p_trip_id: string }
        Returns: {
          id: string
          code: string
          kind: string
          value: number
          amount: number
        }[]
      }
      my_application_contact: {
        Args: { p_trip_id: string }
        Returns: {
          id: string
          full_name: string
          email: string
          locale: string
          status: Database["public"]["Enums"]["application_status"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          amount_paid: number
          discount_amount: number
        }[]
      }
      notify_transfer: {
        Args: { p_application_id: string }
        Returns: boolean
      }
      my_discount_codes: {
        Args: { p_trip_id: string }
        Returns: {
          id: string
          code: string
          kind: string
          value: number
          amount: number
        }[]
      }
      redeem_access_code: { Args: { p_code: string }; Returns: string }
      survey_invite: {
        Args: { p_token: string }
        Returns: {
          trip_title: string
          trip_title_en: string | null
          locale: string
          answered: boolean
        }[]
      }
      submit_survey: {
        Args: {
          p_token: string
          p_first_time: boolean
          p_satisfaction: number
          p_intentions: number | null
          p_safety: number
          p_recommend: boolean
          p_improvements: string[]
          p_comment: string | null
        }
        Returns: string
      }
      shared_material: {
        Args: { p_token: string }
        Returns: {
          title: string
          html: string
        }[]
      }
      shared_article: {
        Args: { p_token: string }
        Returns: {
          title: string
          title_en: string | null
          excerpt: string | null
          excerpt_en: string | null
          body: string
          body_en: string | null
          cover_url: string | null
          audio_url: string | null
          audio_url_en: string | null
          category: Database["public"]["Enums"]["article_category"]
          body_format: string
        }[]
      }
    }
    Enums: {
      admin_notification_kind:
        | "application_new"
        | "application_health_flag"
        | "email_failed"
        | "payment_proof"
      application_status:
        | "pending_review"
        | "needs_conversation"
        | "approved"
        | "rejected"
        | "expired"
      article_category:
        | "preparacion"
        | "salud"
        | "evolucion"
        | "tecnologia"
        | "testimonios"
      article_status: "draft" | "published"
      content_access_level: "publico" | "miembros" | "programa"
      faq_placement: "general" | "sesiones" | "viajes"
      payment_status: "pending" | "deposit_paid" | "paid" | "waived"
      scheduled_email_kind:
        | "payment_reminder"
        | "forms_pending"
        | "preparation"
        | "final_details"
        | "integration"
        | "feedback"
        | "event_reminder_1"
        | "event_reminder_2"
      testimonial_placement: "home" | "sesiones" | "viajes" | "contenidos"
      trip_category: "mixto" | "mujeres" | "hombres" | "avanzados"
      trip_status: "draft" | "open" | "closed" | "completed"
      trip_type: "retiro" | "ceremonia"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      admin_notification_kind: [
        "application_new",
        "application_health_flag",
        "email_failed",
        "payment_proof",
      ],
      application_status: [
        "pending_review",
        "needs_conversation",
        "approved",
        "rejected",
        "expired",
      ],
      article_category: [
        "preparacion",
        "salud",
        "evolucion",
        "tecnologia",
        "testimonios",
      ],
      article_status: ["draft", "published"],
      content_access_level: ["publico", "miembros", "programa"],
      faq_placement: ["general", "sesiones", "viajes"],
      payment_status: ["pending", "deposit_paid", "paid", "waived"],
      scheduled_email_kind: [
        "payment_reminder",
        "forms_pending",
        "preparation",
        "final_details",
        "integration",
        "feedback",
        "event_reminder_1",
        "event_reminder_2",
      ],
      testimonial_placement: ["home", "sesiones", "viajes", "contenidos"],
      trip_category: ["mixto", "mujeres", "hombres", "avanzados"],
      trip_status: ["draft", "open", "closed", "completed"],
      trip_type: ["retiro", "ceremonia"],
    },
  },
} as const
