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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      casa_storage: {
        Row: {
          casa_id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          casa_id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "casa_storage_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      casas: {
        Row: {
          codigo_convite: string
          created_at: string
          criada_por: string
          id: string
          limite_aprovacao: number
          nome: string
        }
        ComputedFields: never
        Insert: {
          codigo_convite?: string
          created_at?: string
          criada_por?: string
          id?: string
          limite_aprovacao?: number
          nome: string
        }
        Update: {
          codigo_convite?: string
          created_at?: string
          criada_por?: string
          id?: string
          limite_aprovacao?: number
          nome?: string
        }
        Relationships: []
      }
      membros: {
        Row: {
          casa_id: string
          created_at: string
          email: string
          nome: string
          papel: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          casa_id: string
          created_at?: string
          email?: string
          nome?: string
          papel: string
          user_id: string
        }
        Update: {
          casa_id?: string
          created_at?: string
          email?: string
          nome?: string
          papel?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_lancamentos: {
        Row: {
          anuncios: number
          casa_id: string
          conta: string
          created_at: string
          data: string
          faturamento: number
          id: string
          obs: string
          operacao: number
          produto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anuncios?: number
          casa_id?: string
          conta?: string
          created_at?: string
          data: string
          faturamento?: number
          id?: string
          obs?: string
          operacao?: number
          produto: string
          user_id?: string
        }
        Update: {
          anuncios?: number
          casa_id?: string
          conta?: string
          created_at?: string
          data?: string
          faturamento?: number
          id?: string
          obs?: string
          operacao?: number
          produto?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_lancamentos_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_produtos: {
        Row: {
          casa_id: string
          created_at: string
          id: string
          nome: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          casa_id?: string
          created_at?: string
          id?: string
          nome: string
          user_id?: string
        }
        Update: {
          casa_id?: string
          created_at?: string
          id?: string
          nome?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_produtos_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_resumos: {
        Row: {
          casa_id: string
          created_at: string
          id: string
          periodo: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          casa_id?: string
          created_at?: string
          id?: string
          periodo: string
          texto: string
          user_id?: string
        }
        Update: {
          casa_id?: string
          created_at?: string
          id?: string
          periodo?: string
          texto?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_resumos_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          casa_id: string
          created_at: string
          delivered_quantity: number
          id: string
          product_id: string | null
          product_name: string
          purchase_order_id: string
          quantity: number
          total: number
          unit_price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          casa_id?: string
          created_at?: string
          delivered_quantity?: number
          id?: string
          product_id?: string | null
          product_name: string
          purchase_order_id: string
          quantity?: number
          total?: number
          unit_price?: number
          user_id?: string
        }
        Update: {
          casa_id?: string
          created_at?: string
          delivered_quantity?: number
          id?: string
          product_id?: string | null
          product_name?: string
          purchase_order_id?: string
          quantity?: number
          total?: number
          unit_price?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          casa_id: string
          created_at: string
          delivery_date: string | null
          id: string
          notes: string | null
          order_date: string
          status: string
          supplier: string | null
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          casa_id?: string
          created_at?: string
          delivery_date?: string | null
          id?: string
          notes?: string | null
          order_date: string
          status?: string
          supplier?: string | null
          total?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          casa_id?: string
          created_at?: string
          delivery_date?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          status?: string
          supplier?: string | null
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_casa_id_fkey"
            columns: ["casa_id"]
            isOneToOne: false
            referencedRelation: "casas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      criar_casa: {
        Args: { meu_nome: string; nome_casa: string; papel?: string }
        Returns: {
          codigo_convite: string
          created_at: string
          criada_por: string
          id: string
          limite_aprovacao: number
          nome: string
        }
        SetofOptions: {
          from: "*"
          to: "casas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      entrar_na_casa: {
        Args: { codigo: string; meu_nome: string }
        Returns: string
      }
      meu_papel: { Args: Record<PropertyKey, never>; Returns: string }
      minha_casa: { Args: Record<PropertyKey, never>; Returns: string }
      novo_codigo_convite: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
