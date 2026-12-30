import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { PROTO_REGISTRY, PROTO_MODULES, DEFAULT_PROTO_MODULE, ProtoMeta, ProtoModule } from '../proto-registry';
import { PROTO_META } from '../proto-meta.generated';

/*
  Supabase table (run once in your Supabase SQL editor):

  CREATE TABLE prototypes (
    id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    slug        TEXT        UNIQUE NOT NULL,
    title       TEXT        NOT NULL,
    description TEXT        DEFAULT '',
    figma       TEXT        DEFAULT '',
    status      TEXT        DEFAULT 'pending'
                            CHECK (status IN ('pending','wip','live','archived')),
    created_at  TIMESTAMPTZ DEFAULT now(),
    module      TEXT        -- dashboard group; NULL → module from proto-registry.ts
  );

  -- Existing databases:
  ALTER TABLE prototypes ADD COLUMN IF NOT EXISTS module TEXT;

  -- Allow anonymous read + insert + update (adjust RLS to your needs):
  ALTER TABLE prototypes ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "public read"   ON prototypes FOR SELECT USING (true);
  CREATE POLICY "public insert" ON prototypes FOR INSERT WITH CHECK (true);
  CREATE POLICY "public update" ON prototypes FOR UPDATE USING (true);
*/

export interface PrototypeDef {
  id?: string;
  slug: string;
  title: string;
  description?: string;
  figma?: string;
  status: 'pending' | 'wip' | 'live' | 'archived';
  created_at?: string;
  /** true when an Angular component exists in proto-registry.ts */
  hasComponent: boolean;
  /** Product module the dashboard groups by — Supabase value wins over proto-registry.ts */
  module: ProtoModule;
  /** ISO date of the last change — git history (proto-meta.generated.ts), else created_at */
  updated_at?: string;
  /** Last human author from git history */
  author?: string;
  /** Thumbnail under assets/previews, when captured */
  previewUrl?: string;
  /** Marked `audit: false` in proto-registry.ts (animation, visual experiment) */
  noAudit?: boolean;
}

function asModule(v: string | null | undefined): ProtoModule | undefined {
  return (PROTO_MODULES as readonly string[]).includes(v ?? '') ? v as ProtoModule : undefined;
}

/** Adds git-derived freshness + preview info from proto-meta.generated.ts. */
function withMeta(p: Omit<PrototypeDef, 'module'> & { module?: string | null }): PrototypeDef {
  const meta = PROTO_META[p.slug] ?? {};
  const local = PROTO_REGISTRY.find(r => r.slug === p.slug);
  return {
    ...p,
    module: asModule(p.module) ?? local?.module ?? DEFAULT_PROTO_MODULE,
    updated_at: meta.updated ?? p.created_at,
    author: meta.author,
    noAudit: local?.audit === false,
    previewUrl: meta.preview ? `assets/previews/${p.slug}.jpg` : undefined,
  };
}

@Injectable({ providedIn: 'root' })
export class PrototypeService {
  private supabase: SupabaseClient | null = null;
  readonly hasSupabase: boolean;

  private get localSlugs(): Set<string> {
    return new Set(PROTO_REGISTRY.map(p => p.slug));
  }

  constructor() {
    this.hasSupabase = !!(
      environment.supabaseUrl &&
      environment.supabaseAnonKey &&
      environment.supabaseUrl !== 'YOUR_SUPABASE_URL'
    );
    if (this.hasSupabase) {
      this.supabase = createClient(environment.supabaseUrl, environment.supabaseAnonKey);
    }
  }

  /** Returns all non-archived prototypes, merging Supabase + local registry. */
  async list(): Promise<PrototypeDef[]> {
    if (!this.supabase) {
      return PROTO_REGISTRY.map(p => withMeta({ ...p, hasComponent: true }));
    }

    const { data, error } = await this.supabase
      .from('prototypes')
      .select('*')
      .neq('status', 'archived')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[PrototypeService] Supabase error, falling back to local registry:', error.message);
      return PROTO_REGISTRY.map(p => withMeta({ ...p, hasComponent: true }));
    }

    const supabaseEntries = (data ?? []).map((row: any) => {
      const local = PROTO_REGISTRY.find(p => p.slug === row.slug);
      return {
        ...row,
        // Supabase status wins once a user explicitly sets one (wip/live/archived).
        // When Supabase still has the default 'pending' but a local component exists,
        // fall back to local registry status so existing prototypes don't regress.
        status: row.status === 'pending' && local ? local.status : row.status,
        hasComponent: !!local,
      };
    });

    // Append local-only entries not yet in Supabase
    const supabaseSlugs = new Set(supabaseEntries.map(p => p.slug));
    const localOnly = PROTO_REGISTRY
      .filter(p => !supabaseSlugs.has(p.slug) && p.status !== 'archived')
      .map(p => ({ ...p, hasComponent: true }));

    return [...supabaseEntries, ...localOnly].map(withMeta);
  }

  /** Creates a new prototype entry in Supabase (status = 'pending'). */
  async create(proto: Pick<PrototypeDef, 'slug' | 'title' | 'description' | 'figma'>): Promise<PrototypeDef> {
    if (!this.supabase) throw new Error('Supabase is not configured.');

    const { data, error } = await this.supabase
      .from('prototypes')
      .insert({ ...proto, status: 'pending' })
      .select()
      .single();

    if (error) throw error;
    return withMeta({ ...data, hasComponent: false });
  }

  /** Moves a prototype to another dashboard module (needs the `module` column — see top). */
  async setModule(proto: PrototypeDef, module: ProtoModule): Promise<PrototypeDef> {
    return this.save(proto, { module });
  }

  /** Updates the status of a prototype. UPSERTs into Supabase so that
   *  local-registry-only prototypes (no row yet) get a row on first toggle. */
  async setStatus(proto: PrototypeDef, status: PrototypeDef['status']): Promise<PrototypeDef> {
    return this.save(proto, { status });
  }

  /** Patches a prototype row, inserting it first for local-registry-only prototypes. */
  private async save(proto: PrototypeDef, patch: Partial<Pick<PrototypeDef, 'status' | 'module'>>): Promise<PrototypeDef> {
    if (!this.supabase) throw new Error('Supabase is not configured.');

    if (proto.id) {
      const { data, error } = await this.supabase
        .from('prototypes')
        .update(patch)
        .eq('id', proto.id)
        .select()
        .single();
      if (error) throw error;
      return withMeta({ ...proto, ...data, hasComponent: proto.hasComponent });
    }

    const { data, error } = await this.supabase
      .from('prototypes')
      .insert({
        slug: proto.slug,
        title: proto.title,
        description: proto.description ?? '',
        figma: proto.figma ?? '',
        status: proto.status,
        ...patch,
      })
      .select()
      .single();
    if (error) throw error;
    return withMeta({ ...proto, ...data, hasComponent: proto.hasComponent });
  }

  /** Soft-deletes a prototype by setting status = 'archived'. */
  async archive(proto: PrototypeDef): Promise<void> {
    if (proto.id && this.supabase) {
      const { error } = await this.supabase
        .from('prototypes')
        .update({ status: 'archived' })
        .eq('id', proto.id);
      if (error) throw error;
    }
    // If no Supabase id (local-only), nothing to do — user must edit proto-registry.ts manually
  }
}
