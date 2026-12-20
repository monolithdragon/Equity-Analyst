
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "balance_sheets": {
                  Row: {
                    "accounting_standard": Database["public"]['Enums']["accounting_standard"],"accounts_payable": number | null,"cash_and_equivalents": number | null,"commercial_paper": number | null,"currency": string,"current_portion_long_term_debt": number | null,"data_quality": Database["public"]['Enums']["data_quality"],"equity_attributable_parent": number | null,"fetched_at": string,"filed_at": string | null,"fiscal_period": string,"fiscal_year": number,"goodwill": number | null,"id": string,"instrument_id": string,"intangible_assets": number | null,"inventory": number | null,"is_restated": boolean,"lease_liabilities": number | null,"line_sources": NonNullable<Json>,"long_term_debt": number | null,"minority_interest": number | null,"period_end": string,"period_start": string | null,"period_type": Database["public"]['Enums']["period_type"],"ppe_net": number | null,"preferred_equity": number | null,"provider_id": string,"receivables": number | null,"shares_outstanding": number | null,"short_term_debt": number | null,"short_term_investments": number | null,"source_ref": string | null,"total_assets": number | null,"total_current_assets": number | null,"total_current_liabilities": number | null,"total_equity": number | null,"total_liabilities": number | null,"total_non_current_assets": number | null,"total_non_current_liabilities": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accounting_standard": Database["public"]['Enums']["accounting_standard"],"accounts_payable"?: number | null,"cash_and_equivalents"?: number | null,"commercial_paper"?: number | null,"currency": string,"current_portion_long_term_debt"?: number | null,"data_quality": Database["public"]['Enums']["data_quality"],"equity_attributable_parent"?: number | null,"fetched_at": string,"filed_at"?: string | null,"fiscal_period": string,"fiscal_year": number,"goodwill"?: number | null,"id"?: string,"instrument_id": string,"intangible_assets"?: number | null,"inventory"?: number | null,"is_restated"?: boolean,"lease_liabilities"?: number | null,"line_sources"?: NonNullable<Json>,"long_term_debt"?: number | null,"minority_interest"?: number | null,"period_end": string,"period_start"?: string | null,"period_type": Database["public"]['Enums']["period_type"],"ppe_net"?: number | null,"preferred_equity"?: number | null,"provider_id": string,"receivables"?: number | null,"shares_outstanding"?: number | null,"short_term_debt"?: number | null,"short_term_investments"?: number | null,"source_ref"?: string | null,"total_assets"?: number | null,"total_current_assets"?: number | null,"total_current_liabilities"?: number | null,"total_equity"?: number | null,"total_liabilities"?: number | null,"total_non_current_assets"?: number | null,"total_non_current_liabilities"?: number | null
                  }
                  Update: {
                    "accounting_standard"?: Database["public"]['Enums']["accounting_standard"],"accounts_payable"?: number | null,"cash_and_equivalents"?: number | null,"commercial_paper"?: number | null,"currency"?: string,"current_portion_long_term_debt"?: number | null,"data_quality"?: Database["public"]['Enums']["data_quality"],"equity_attributable_parent"?: number | null,"fetched_at"?: string,"filed_at"?: string | null,"fiscal_period"?: string,"fiscal_year"?: number,"goodwill"?: number | null,"id"?: string,"instrument_id"?: string,"intangible_assets"?: number | null,"inventory"?: number | null,"is_restated"?: boolean,"lease_liabilities"?: number | null,"line_sources"?: NonNullable<Json>,"long_term_debt"?: number | null,"minority_interest"?: number | null,"period_end"?: string,"period_start"?: string | null,"period_type"?: Database["public"]['Enums']["period_type"],"ppe_net"?: number | null,"preferred_equity"?: number | null,"provider_id"?: string,"receivables"?: number | null,"shares_outstanding"?: number | null,"short_term_debt"?: number | null,"short_term_investments"?: number | null,"source_ref"?: string | null,"total_assets"?: number | null,"total_current_assets"?: number | null,"total_current_liabilities"?: number | null,"total_equity"?: number | null,"total_liabilities"?: number | null,"total_non_current_assets"?: number | null,"total_non_current_liabilities"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "balance_sheets_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "balance_sheets_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "balance_sheets_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_flow_statements": {
                  Row: {
                    "accounting_standard": Database["public"]['Enums']["accounting_standard"],"capital_expenditure": number | null,"change_in_working_capital": number | null,"currency": string,"data_quality": Database["public"]['Enums']["data_quality"],"debt_issued": number | null,"debt_repayment": number | null,"depreciation_amortization": number | null,"dividends_paid": number | null,"fetched_at": string,"filed_at": string | null,"fiscal_period": string,"fiscal_year": number,"free_cash_flow_reported": number | null,"id": string,"income_taxes_paid": number | null,"instrument_id": string,"interest_paid": number | null,"is_restated": boolean,"line_sources": NonNullable<Json>,"operating_cash_flow": number | null,"period_end": string,"period_start": string | null,"period_type": Database["public"]['Enums']["period_type"],"provider_id": string,"share_repurchase": number | null,"source_ref": string | null,"stock_based_compensation": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accounting_standard": Database["public"]['Enums']["accounting_standard"],"capital_expenditure"?: number | null,"change_in_working_capital"?: number | null,"currency": string,"data_quality": Database["public"]['Enums']["data_quality"],"debt_issued"?: number | null,"debt_repayment"?: number | null,"depreciation_amortization"?: number | null,"dividends_paid"?: number | null,"fetched_at": string,"filed_at"?: string | null,"fiscal_period": string,"fiscal_year": number,"free_cash_flow_reported"?: number | null,"id"?: string,"income_taxes_paid"?: number | null,"instrument_id": string,"interest_paid"?: number | null,"is_restated"?: boolean,"line_sources"?: NonNullable<Json>,"operating_cash_flow"?: number | null,"period_end": string,"period_start"?: string | null,"period_type": Database["public"]['Enums']["period_type"],"provider_id": string,"share_repurchase"?: number | null,"source_ref"?: string | null,"stock_based_compensation"?: number | null
                  }
                  Update: {
                    "accounting_standard"?: Database["public"]['Enums']["accounting_standard"],"capital_expenditure"?: number | null,"change_in_working_capital"?: number | null,"currency"?: string,"data_quality"?: Database["public"]['Enums']["data_quality"],"debt_issued"?: number | null,"debt_repayment"?: number | null,"depreciation_amortization"?: number | null,"dividends_paid"?: number | null,"fetched_at"?: string,"filed_at"?: string | null,"fiscal_period"?: string,"fiscal_year"?: number,"free_cash_flow_reported"?: number | null,"id"?: string,"income_taxes_paid"?: number | null,"instrument_id"?: string,"interest_paid"?: number | null,"is_restated"?: boolean,"line_sources"?: NonNullable<Json>,"operating_cash_flow"?: number | null,"period_end"?: string,"period_start"?: string | null,"period_type"?: Database["public"]['Enums']["period_type"],"provider_id"?: string,"share_repurchase"?: number | null,"source_ref"?: string | null,"stock_based_compensation"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_flow_statements_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "cash_flow_statements_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_flow_statements_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"currencies": {
                  Row: {
                    "code": string,"decimals": number,"name_hu": string,"parent_code": string | null,"parent_factor": number | null,"symbol": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"decimals": number,"name_hu": string,"parent_code"?: string | null,"parent_factor"?: number | null,"symbol"?: string | null
                  }
                  Update: {
                    "code"?: string,"decimals"?: number,"name_hu"?: string,"parent_code"?: string | null,"parent_factor"?: number | null,"symbol"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "currencies_parent_code_fkey"
      columns: ["parent_code"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"data_providers": {
                  Row: {
                    "capabilities": (string)[],"daily_limit": number | null,"default_quality": Database["public"]['Enums']["data_quality"],"id": string,"is_enabled": boolean,"name": string,"notes_hu": string | null,"per_minute_limit": number | null,"priority": number,"requires_api_key": boolean,"terms_url": string | null,"website": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capabilities": (string)[],"daily_limit"?: number | null,"default_quality": Database["public"]['Enums']["data_quality"],"id": string,"is_enabled"?: boolean,"name": string,"notes_hu"?: string | null,"per_minute_limit"?: number | null,"priority": number,"requires_api_key": boolean,"terms_url"?: string | null,"website": string
                  }
                  Update: {
                    "capabilities"?: (string)[],"daily_limit"?: number | null,"default_quality"?: Database["public"]['Enums']["data_quality"],"id"?: string,"is_enabled"?: boolean,"name"?: string,"notes_hu"?: string | null,"per_minute_limit"?: number | null,"priority"?: number,"requires_api_key"?: boolean,"terms_url"?: string | null,"website"?: string
                  }
                  Relationships: [
                    
                  ]
                },"data_update_logs": {
                  Row: {
                    "capability": string,"duration_ms": number | null,"error_code": string | null,"http_status": number | null,"id": number,"instrument_id": string | null,"listing_id": string | null,"message": string | null,"operation": string,"provider_id": string,"requested_at": string,"status": Database["public"]['Enums']["update_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "capability": string,"duration_ms"?: number | null,"error_code"?: string | null,"http_status"?: number | null,"id"?: never,"instrument_id"?: string | null,"listing_id"?: string | null,"message"?: string | null,"operation": string,"provider_id": string,"requested_at"?: string,"status": Database["public"]['Enums']["update_status"]
                  }
                  Update: {
                    "capability"?: string,"duration_ms"?: number | null,"error_code"?: string | null,"http_status"?: number | null,"id"?: never,"instrument_id"?: string | null,"listing_id"?: string | null,"message"?: string | null,"operation"?: string,"provider_id"?: string,"requested_at"?: string,"status"?: Database["public"]['Enums']["update_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_update_logs_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_update_logs_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_update_logs_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"dividends": {
                  Row: {
                    "amount": number,"currency": string,"data_quality": Database["public"]['Enums']["data_quality"],"declaration_date": string | null,"dividend_type": string,"ex_date": string,"fetched_at": string,"id": string,"listing_id": string,"pay_date": string | null,"provider_id": string,"record_date": string | null,"source_ref": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"currency": string,"data_quality": Database["public"]['Enums']["data_quality"],"declaration_date"?: string | null,"dividend_type"?: string,"ex_date": string,"fetched_at": string,"id"?: string,"listing_id": string,"pay_date"?: string | null,"provider_id": string,"record_date"?: string | null,"source_ref"?: string | null
                  }
                  Update: {
                    "amount"?: number,"currency"?: string,"data_quality"?: Database["public"]['Enums']["data_quality"],"declaration_date"?: string | null,"dividend_type"?: string,"ex_date"?: string,"fetched_at"?: string,"id"?: string,"listing_id"?: string,"pay_date"?: string | null,"provider_id"?: string,"record_date"?: string | null,"source_ref"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dividends_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "dividends_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dividends_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"exchanges": {
                  Row: {
                    "city": string | null,"country_code": string,"is_active": boolean,"mic": string,"name": string,"operating_mic": string | null,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"country_code": string,"is_active"?: boolean,"mic": string,"name": string,"operating_mic"?: string | null,"timezone": string
                  }
                  Update: {
                    "city"?: string | null,"country_code"?: string,"is_active"?: boolean,"mic"?: string,"name"?: string,"operating_mic"?: string | null,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"fx_rates": {
                  Row: {
                    "base_currency": string,"fetched_at": string,"provider_id": string,"quote_currency": string,"rate": number,"rate_date": string,"source_ref": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "base_currency": string,"fetched_at": string,"provider_id": string,"quote_currency": string,"rate": number,"rate_date": string,"source_ref"?: string | null
                  }
                  Update: {
                    "base_currency"?: string,"fetched_at"?: string,"provider_id"?: string,"quote_currency"?: string,"rate"?: number,"rate_date"?: string,"source_ref"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fx_rates_base_currency_fkey"
      columns: ["base_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "fx_rates_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fx_rates_quote_currency_fkey"
      columns: ["quote_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"historical_prices": {
                  Row: {
                    "adjusted_close": number | null,"close": number,"currency": string,"fetched_at": string,"high": number | null,"interval": Database["public"]['Enums']["price_interval"],"listing_id": string,"low": number | null,"open": number | null,"price_date": string,"provider_id": string,"volume": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adjusted_close"?: number | null,"close": number,"currency": string,"fetched_at": string,"high"?: number | null,"interval": Database["public"]['Enums']["price_interval"],"listing_id": string,"low"?: number | null,"open"?: number | null,"price_date": string,"provider_id": string,"volume"?: number | null
                  }
                  Update: {
                    "adjusted_close"?: number | null,"close"?: number,"currency"?: string,"fetched_at"?: string,"high"?: number | null,"interval"?: Database["public"]['Enums']["price_interval"],"listing_id"?: string,"low"?: number | null,"open"?: number | null,"price_date"?: string,"provider_id"?: string,"volume"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "historical_prices_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "historical_prices_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "historical_prices_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"income_statements": {
                  Row: {
                    "accounting_standard": Database["public"]['Enums']["accounting_standard"],"cost_of_revenue": number | null,"currency": string,"data_quality": Database["public"]['Enums']["data_quality"],"depreciation_amortization": number | null,"ebitda": number | null,"eps_basic": number | null,"eps_diluted": number | null,"fetched_at": string,"filed_at": string | null,"fiscal_period": string,"fiscal_year": number,"gross_profit": number | null,"id": string,"income_tax": number | null,"instrument_id": string,"interest_expense": number | null,"interest_income": number | null,"is_restated": boolean,"line_sources": NonNullable<Json>,"net_income": number | null,"net_income_attributable_parent": number | null,"operating_expenses": number | null,"operating_income": number | null,"other_non_operating_income": number | null,"period_end": string,"period_start": string | null,"period_type": Database["public"]['Enums']["period_type"],"preferred_dividends": number | null,"pretax_income": number | null,"provider_id": string,"research_development": number | null,"revenue": number | null,"selling_general_admin": number | null,"source_ref": string | null,"weighted_shares_basic": number | null,"weighted_shares_diluted": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accounting_standard": Database["public"]['Enums']["accounting_standard"],"cost_of_revenue"?: number | null,"currency": string,"data_quality": Database["public"]['Enums']["data_quality"],"depreciation_amortization"?: number | null,"ebitda"?: number | null,"eps_basic"?: number | null,"eps_diluted"?: number | null,"fetched_at": string,"filed_at"?: string | null,"fiscal_period": string,"fiscal_year": number,"gross_profit"?: number | null,"id"?: string,"income_tax"?: number | null,"instrument_id": string,"interest_expense"?: number | null,"interest_income"?: number | null,"is_restated"?: boolean,"line_sources"?: NonNullable<Json>,"net_income"?: number | null,"net_income_attributable_parent"?: number | null,"operating_expenses"?: number | null,"operating_income"?: number | null,"other_non_operating_income"?: number | null,"period_end": string,"period_start"?: string | null,"period_type": Database["public"]['Enums']["period_type"],"preferred_dividends"?: number | null,"pretax_income"?: number | null,"provider_id": string,"research_development"?: number | null,"revenue"?: number | null,"selling_general_admin"?: number | null,"source_ref"?: string | null,"weighted_shares_basic"?: number | null,"weighted_shares_diluted"?: number | null
                  }
                  Update: {
                    "accounting_standard"?: Database["public"]['Enums']["accounting_standard"],"cost_of_revenue"?: number | null,"currency"?: string,"data_quality"?: Database["public"]['Enums']["data_quality"],"depreciation_amortization"?: number | null,"ebitda"?: number | null,"eps_basic"?: number | null,"eps_diluted"?: number | null,"fetched_at"?: string,"filed_at"?: string | null,"fiscal_period"?: string,"fiscal_year"?: number,"gross_profit"?: number | null,"id"?: string,"income_tax"?: number | null,"instrument_id"?: string,"interest_expense"?: number | null,"interest_income"?: number | null,"is_restated"?: boolean,"line_sources"?: NonNullable<Json>,"net_income"?: number | null,"net_income_attributable_parent"?: number | null,"operating_expenses"?: number | null,"operating_income"?: number | null,"other_non_operating_income"?: number | null,"period_end"?: string,"period_start"?: string | null,"period_type"?: Database["public"]['Enums']["period_type"],"preferred_dividends"?: number | null,"pretax_income"?: number | null,"provider_id"?: string,"research_development"?: number | null,"revenue"?: number | null,"selling_general_admin"?: number | null,"source_ref"?: string | null,"weighted_shares_basic"?: number | null,"weighted_shares_diluted"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "income_statements_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "income_statements_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "income_statements_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"instrument_identifiers": {
                  Row: {
                    "id_type": string,"instrument_id": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id_type": string,"instrument_id": string,"value": string
                  }
                  Update: {
                    "id_type"?: string,"instrument_id"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "instrument_identifiers_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    }
                  ]
                },"instrument_views": {
                  Row: {
                    "instrument_id": string,"last_viewed_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "instrument_id": string,"last_viewed_at"?: string,"user_id": string
                  }
                  Update: {
                    "instrument_id"?: string,"last_viewed_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "instrument_views_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    }
                  ]
                },"instruments": {
                  Row: {
                    "country_code": string | null,"created_at": string,"data_quality": Database["public"]['Enums']["data_quality"] | null,"description": string | null,"fetched_at": string | null,"id": string,"industry": string | null,"instrument_type": Database["public"]['Enums']["instrument_type"],"name": string,"provider_id": string | null,"sector": string | null,"updated_at": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code"?: string | null,"created_at"?: string,"data_quality"?: Database["public"]['Enums']["data_quality"] | null,"description"?: string | null,"fetched_at"?: string | null,"id"?: string,"industry"?: string | null,"instrument_type": Database["public"]['Enums']["instrument_type"],"name": string,"provider_id"?: string | null,"sector"?: string | null,"updated_at"?: string,"website"?: string | null
                  }
                  Update: {
                    "country_code"?: string | null,"created_at"?: string,"data_quality"?: Database["public"]['Enums']["data_quality"] | null,"description"?: string | null,"fetched_at"?: string | null,"id"?: string,"industry"?: string | null,"instrument_type"?: Database["public"]['Enums']["instrument_type"],"name"?: string,"provider_id"?: string | null,"sector"?: string | null,"updated_at"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "instruments_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "created_at": string,"exchange_mic": string,"figi": string | null,"id": string,"instrument_id": string,"is_primary": boolean,"symbol": string,"trading_currency": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exchange_mic": string,"figi"?: string | null,"id"?: string,"instrument_id": string,"is_primary"?: boolean,"symbol": string,"trading_currency": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"exchange_mic"?: string,"figi"?: string | null,"id"?: string,"instrument_id"?: string,"is_primary"?: boolean,"symbol"?: string,"trading_currency"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_exchange_mic_fkey"
      columns: ["exchange_mic"]
isOneToOne: false
      referencedRelation: "exchanges"
      referencedColumns: ["mic"]
    },{
      foreignKeyName: "listings_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_trading_currency_fkey"
      columns: ["trading_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"market_quotes": {
                  Row: {
                    "currency": string,"day_high": number | null,"day_low": number | null,"delay": Database["public"]['Enums']["data_delay"],"fetched_at": string,"listing_id": string,"open": number | null,"previous_close": number | null,"price": number,"provider_id": string,"quote_time": string,"volume": number | null,"week52_high": number | null,"week52_low": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "currency": string,"day_high"?: number | null,"day_low"?: number | null,"delay": Database["public"]['Enums']["data_delay"],"fetched_at": string,"listing_id": string,"open"?: number | null,"previous_close"?: number | null,"price": number,"provider_id": string,"quote_time": string,"volume"?: number | null,"week52_high"?: number | null,"week52_low"?: number | null
                  }
                  Update: {
                    "currency"?: string,"day_high"?: number | null,"day_low"?: number | null,"delay"?: Database["public"]['Enums']["data_delay"],"fetched_at"?: string,"listing_id"?: string,"open"?: number | null,"previous_close"?: number | null,"price"?: number,"provider_id"?: string,"quote_time"?: string,"volume"?: number | null,"week52_high"?: number | null,"week52_low"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "market_quotes_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "market_quotes_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: true
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "market_quotes_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "base_currency": string,"cost_basis_method": string,"created_at": string,"display_name": string | null,"id": string,"theme": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_currency"?: string,"cost_basis_method"?: string,"created_at"?: string,"display_name"?: string | null,"id": string,"theme"?: string,"updated_at"?: string
                  }
                  Update: {
                    "base_currency"?: string,"cost_basis_method"?: string,"created_at"?: string,"display_name"?: string | null,"id"?: string,"theme"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_base_currency_fkey"
      columns: ["base_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"provider_exchange_codes": {
                  Row: {
                    "mic": string,"provider_code": string,"provider_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "mic": string,"provider_code": string,"provider_id": string
                  }
                  Update: {
                    "mic"?: string,"provider_code"?: string,"provider_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "provider_exchange_codes_mic_fkey"
      columns: ["mic"]
isOneToOne: false
      referencedRelation: "exchanges"
      referencedColumns: ["mic"]
    },{
      foreignKeyName: "provider_exchange_codes_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"provider_quota_usage": {
                  Row: {
                    "provider_id": string,"used": number,"window_start": string,"window_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "provider_id": string,"used"?: number,"window_start": string,"window_type": string
                  }
                  Update: {
                    "provider_id"?: string,"used"?: number,"window_start"?: string,"window_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "provider_quota_usage_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"provider_symbols": {
                  Row: {
                    "listing_id": string,"provider_id": string,"provider_symbol": string
                  }
                  ComputedFields: never
                  Insert: {
                    "listing_id": string,"provider_id": string,"provider_symbol": string
                  }
                  Update: {
                    "listing_id"?: string,"provider_id"?: string,"provider_symbol"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "provider_symbols_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "provider_symbols_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_details": {
                  Row: {
                    "accounting_standard": Database["public"]['Enums']["accounting_standard"],"data_quality": Database["public"]['Enums']["data_quality"] | null,"fetched_at": string | null,"fiscal_year_end_month": number | null,"instrument_id": string,"provider_id": string | null,"reporting_currency": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accounting_standard"?: Database["public"]['Enums']["accounting_standard"],"data_quality"?: Database["public"]['Enums']["data_quality"] | null,"fetched_at"?: string | null,"fiscal_year_end_month"?: number | null,"instrument_id": string,"provider_id"?: string | null,"reporting_currency"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "accounting_standard"?: Database["public"]['Enums']["accounting_standard"],"data_quality"?: Database["public"]['Enums']["data_quality"] | null,"fetched_at"?: string | null,"fiscal_year_end_month"?: number | null,"instrument_id"?: string,"provider_id"?: string | null,"reporting_currency"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_details_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: true
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_details_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_details_reporting_currency_fkey"
      columns: ["reporting_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"stock_key_stats": {
                  Row: {
                    "as_of_date": string,"beta": number | null,"data_quality": Database["public"]['Enums']["data_quality"],"fetched_at": string,"float_shares": number | null,"forward_eps": number | null,"forward_eps_currency": string | null,"instrument_id": string,"is_estimate": boolean,"provider_id": string,"shares_outstanding": number | null,"source_ref": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "as_of_date": string,"beta"?: number | null,"data_quality": Database["public"]['Enums']["data_quality"],"fetched_at": string,"float_shares"?: number | null,"forward_eps"?: number | null,"forward_eps_currency"?: string | null,"instrument_id": string,"is_estimate"?: boolean,"provider_id": string,"shares_outstanding"?: number | null,"source_ref"?: string | null
                  }
                  Update: {
                    "as_of_date"?: string,"beta"?: number | null,"data_quality"?: Database["public"]['Enums']["data_quality"],"fetched_at"?: string,"float_shares"?: number | null,"forward_eps"?: number | null,"forward_eps_currency"?: string | null,"instrument_id"?: string,"is_estimate"?: boolean,"provider_id"?: string,"shares_outstanding"?: number | null,"source_ref"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_key_stats_forward_eps_currency_fkey"
      columns: ["forward_eps_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "stock_key_stats_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_key_stats_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_split_checks": {
                  Row: {
                    "data_quality": Database["public"]['Enums']["data_quality"],"fetched_at": string,"instrument_id": string,"provider_id": string,"split_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "data_quality": Database["public"]['Enums']["data_quality"],"fetched_at": string,"instrument_id": string,"provider_id": string,"split_count": number
                  }
                  Update: {
                    "data_quality"?: Database["public"]['Enums']["data_quality"],"fetched_at"?: string,"instrument_id"?: string,"provider_id"?: string,"split_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_split_checks_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: true
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_split_checks_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_splits": {
                  Row: {
                    "data_quality": Database["public"]['Enums']["data_quality"],"fetched_at": string,"instrument_id": string,"provider_id": string,"ratio_from": number,"ratio_to": number,"source_ref": string | null,"split_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "data_quality": Database["public"]['Enums']["data_quality"],"fetched_at": string,"instrument_id": string,"provider_id": string,"ratio_from": number,"ratio_to": number,"source_ref"?: string | null,"split_date": string
                  }
                  Update: {
                    "data_quality"?: Database["public"]['Enums']["data_quality"],"fetched_at"?: string,"instrument_id"?: string,"provider_id"?: string,"ratio_from"?: number,"ratio_to"?: number,"source_ref"?: string | null,"split_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_splits_instrument_id_fkey"
      columns: ["instrument_id"]
isOneToOne: false
      referencedRelation: "instruments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_splits_provider_id_fkey"
      columns: ["provider_id"]
isOneToOne: false
      referencedRelation: "data_providers"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "consume_provider_quota":
{ Args: { "p_cost"?: number,"p_provider": string }; Returns: boolean
                           }
          }
          Enums: {
            "accounting_standard": "US_GAAP"|"IFRS"|"OTHER"|"UNKNOWN","data_delay": "realtime"|"delayed"|"end_of_day"|"periodic","data_quality": "A"|"B"|"C"|"D","instrument_type": "stock"|"etf","period_type": "FY"|"H"|"Q"|"TTM","price_interval": "1d"|"1wk"|"1mo","update_status": "success"|"partial"|"not_found"|"rate_limited"|"quota_exhausted"|"failed"|"skipped_fresh"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "accounting_standard": ["US_GAAP", "IFRS", "OTHER", "UNKNOWN"],"data_delay": ["realtime", "delayed", "end_of_day", "periodic"],"data_quality": ["A", "B", "C", "D"],"instrument_type": ["stock", "etf"],"period_type": ["FY", "H", "Q", "TTM"],"price_interval": ["1d", "1wk", "1mo"],"update_status": ["success", "partial", "not_found", "rate_limited", "quota_exhausted", "failed", "skipped_fresh"]
          }
        }
} as const
