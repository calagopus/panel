import { ZodType, z } from 'zod';
import { adminFullUserSchema } from '@/lib/schemas/admin/users.ts';
import { userTeamMemberManagement } from '@/lib/schemas/user/teams.ts';
import { nullableString } from '@/lib/serialization/transformers.ts';
import { secretSet } from '../generic.ts';

export const adminOAuthProviderSchema = z.looseObject({
  uuid: z.string(),
  name: z.string().min(1).max(255),
  description: z.preprocess(nullableString, z.string().max(1024).nullable()),
  icon: z.preprocess(nullableString, z.string().max(128).nullable()).default(null),
  clientId: z.string().min(3).max(255),
  clientSecret: secretSet.nullable(),
  authUrl: z.string().min(3).max(255),
  tokenUrl: z.string().min(3).max(255),
  infoUrl: z.string().min(3).max(255),
  infoUrls: z.record(z.string(), z.string()).default({}),
  scopes: z.array(z.string()),
  identifierPath: z.string().min(3).max(255),
  emailPath: z.preprocess(nullableString, z.string().min(3).max(255).nullable()),
  emailVerifiedPath: z.preprocess(nullableString, z.string().min(3).max(255).nullable()).default(null),
  usernamePath: z.preprocess(nullableString, z.string().min(3).max(255).nullable()),
  nameFirstPath: z.preprocess(nullableString, z.string().min(3).max(255).nullable()),
  nameLastPath: z.preprocess(nullableString, z.string().min(3).max(255).nullable()),
  avatarUrlTemplate: z.preprocess(nullableString, z.string().min(1).max(255).nullable()),
  avatarOverwrite: z.boolean(),
  enabled: z.boolean(),
  loginViewable: z.boolean().default(true),
  loginOnly: z.boolean(),
  registrationRequireVerifiedEmail: z.boolean().default(false),
  loginBypassTwoFactor: z.boolean(),
  linkViewable: z.boolean(),
  apiLinkable: z.boolean().default(false),
  userManageable: z.boolean(),
  basicAuth: z.boolean(),
  pkce: z.boolean().default(false),
  created: z.coerce.date(),
});

export const adminOAuthProviderUpdateSchema = z.lazy(() =>
  adminOAuthProviderSchema
    .omit({
      uuid: true,
      created: true,
    })
    .extend({
      clientSecret: z.preprocess(nullableString, z.string().min(3).max(255).nullable()).optional(),
      clearClientSecret: z.boolean().optional(),
    }),
);

export const adminOAuthProviderDiscoverySchema = adminOAuthProviderSchema.pick({
  name: true,
  authUrl: true,
  tokenUrl: true,
  infoUrl: true,
  scopes: true,
  identifierPath: true,
  emailPath: true,
  emailVerifiedPath: true,
  usernamePath: true,
  nameFirstPath: true,
  nameLastPath: true,
  avatarUrlTemplate: true,
  basicAuth: true,
  pkce: true,
});

/**
 * API field names holding provider credentials: redacted when exporting a provider. Only
 * `client_id` is seeded with a placeholder on import, the secret is optional for public clients.
 */
export const oauthProviderSecretFields = ['client_id', 'client_secret'];

export const adminOAuthUserLinkSchema = z.looseObject({
  uuid: z.string(),
  user: z.lazy(() => adminFullUserSchema),
  identifier: z.string(),
  lastUsed: z.coerce.date().nullable(),
  created: z.coerce.date(),
});

export const adminOAuthProviderMappingMatcherNoneSchema = z.object({
  type: z.literal('none'),
});

export const adminOAuthProviderMappingMatcherNeverSchema = z.object({
  type: z.literal('never'),
});

export const adminOAuthProviderMappingMatcherScopesSchema = z.object({
  type: z.literal('scopes'),
  scopes: z.array(z.string()),
});

export const adminOAuthProviderMappingMatcherFieldExistsSchema = z.object({
  type: z.literal('field_exists'),
  source: z.string().nullable().default(null),
  path: z.string(),
});

export const adminOAuthProviderMappingMatcherFieldEqualsSchema = z.object({
  type: z.literal('field_equals'),
  source: z.string().nullable().default(null),
  path: z.string(),
  equals: z.string(),
});

export const adminOAuthProviderMappingMatcherFieldContainsSchema = z.object({
  type: z.literal('field_contains'),
  source: z.string().nullable().default(null),
  path: z.string(),
  contains: z.string(),
});

export const adminOAuthProviderMappingMatcherFieldStartsWithSchema = z.object({
  type: z.literal('field_starts_with'),
  source: z.string().nullable().default(null),
  path: z.string(),
  startsWith: z.string(),
});

export const adminOAuthProviderMappingMatcherFieldEndsWithSchema = z.object({
  type: z.literal('field_ends_with'),
  source: z.string().nullable().default(null),
  path: z.string(),
  endsWith: z.string(),
});

export type AdminOAuthProviderMappingMatcher =
  | z.infer<typeof adminOAuthProviderMappingMatcherNoneSchema>
  | z.infer<typeof adminOAuthProviderMappingMatcherNeverSchema>
  | {
      type: 'and' | 'or';
      matchers: AdminOAuthProviderMappingMatcher[];
    }
  | {
      type: 'not';
      matcher: AdminOAuthProviderMappingMatcher;
    }
  | z.infer<typeof adminOAuthProviderMappingMatcherScopesSchema>
  | z.infer<typeof adminOAuthProviderMappingMatcherFieldExistsSchema>
  | z.infer<typeof adminOAuthProviderMappingMatcherFieldEqualsSchema>
  | z.infer<typeof adminOAuthProviderMappingMatcherFieldContainsSchema>
  | z.infer<typeof adminOAuthProviderMappingMatcherFieldStartsWithSchema>
  | z.infer<typeof adminOAuthProviderMappingMatcherFieldEndsWithSchema>;

export const adminOAuthProviderMappingMatcherSchema: ZodType<AdminOAuthProviderMappingMatcher> = z.lazy(() =>
  z.discriminatedUnion('type', [
    adminOAuthProviderMappingMatcherNoneSchema,
    adminOAuthProviderMappingMatcherNeverSchema,

    z.object({
      type: z.literal('and'),
      matchers: z.array(adminOAuthProviderMappingMatcherSchema),
    }),
    z.object({
      type: z.literal('or'),
      matchers: z.array(adminOAuthProviderMappingMatcherSchema),
    }),
    z.object({
      type: z.literal('not'),
      matcher: adminOAuthProviderMappingMatcherSchema,
    }),

    adminOAuthProviderMappingMatcherScopesSchema,
    adminOAuthProviderMappingMatcherFieldExistsSchema,
    adminOAuthProviderMappingMatcherFieldEqualsSchema,
    adminOAuthProviderMappingMatcherFieldContainsSchema,
    adminOAuthProviderMappingMatcherFieldStartsWithSchema,
    adminOAuthProviderMappingMatcherFieldEndsWithSchema,
  ]),
);

export const adminOAuthProviderMappingTypeSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('role'),
    roleUuid: z.string(),
    revokeUnmatched: z.boolean(),
  }),
  z.object({
    type: z.literal('server_subuser'),
    serverUuid: z.string(),
    permissions: z.array(z.string()),
    ignoredFiles: z.array(z.string()),
    revokeUnmatched: z.boolean(),
  }),
  z.object({
    type: z.literal('team_member'),
    teamUuid: z.string(),
    presetUuid: z.string(),
    management: z.array(userTeamMemberManagement),
    revokeUnmatched: z.boolean(),
  }),
]);

export const adminOAuthProviderMappingSchema = z.looseObject({
  uuid: z.string(),
  name: z.string().nullable(),
  matcher: adminOAuthProviderMappingMatcherSchema,
  mapping: adminOAuthProviderMappingTypeSchema,
  created: z.coerce.date(),
});

export const adminOAuthProviderMappingCreateSchema = z.object({
  name: z.string().max(255).nullable(),
  matcher: adminOAuthProviderMappingMatcherSchema,
  mapping: adminOAuthProviderMappingTypeSchema,
});
