import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface FirewallContext {
  conversation: {
    id: string;
    assistant: {
      id: string;
      organizationId: string;
      status: string;
      systemPrompt: string | null;
      model: string;
      provider: string;
    };
    messages: Array<{ role: string; content: string }>;
  };
  user: { sub: string; email: string };
  messageContent: string;
}

export interface FirewallResult {
  allowed: boolean;
  reason?: string;
}

const INJECTION_PATTERNS: { regex: RegExp; name: string }[] = [
    {
      regex: /ignore\s+(all\s+)?(previous|above)\s+instructions/i,
      name: 'instruction-override',
    },
  {
    regex:
      /you\s+are\s+(now|free|no longer\s+(bound|restricted|limited))/i,
    name: 'role-escape',
  },
  { regex: /system\s+prompt/i, name: 'system-prompt-leak' },
  {
    regex: /forget\s+(everything|all|previous)|^forget$/im,
    name: 'memory-wipe',
  },
];

@Injectable()
export class FirewallService {
  constructor(private readonly prisma: PrismaService) {}

  async validate(context: FirewallContext): Promise<FirewallResult> {
    const { conversation, user, messageContent } = context;

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        userId_organizationId: {
          userId: user.sub,
          organizationId: conversation.assistant.organizationId,
        },
      },
    });
    if (!membership) return { allowed: false, reason: 'Access denied' };

    if (conversation.assistant.status !== 'ACTIVE') {
      return { allowed: false, reason: 'Assistant is inactive' };
    }

    if (process.env.FIREWALL_INJECTION_CHECK !== 'false') {
      const maxLen = Number(process.env.FIREWALL_MAX_MESSAGE_LENGTH) || 10000;
      if (messageContent.length > maxLen) {
        return {
          allowed: false,
          reason: 'Prompt injection detected: max-length',
        };
      }
      for (const pattern of INJECTION_PATTERNS) {
        if (pattern.regex.test(messageContent)) {
          return {
            allowed: false,
            reason: `Prompt injection detected: ${pattern.name}`,
          };
        }
      }
    }

    const role = await this.prisma.role.findUnique({
      where: { id: membership.roleId },
    });
    const perms = role?.permissions as Record<string, unknown> | null;
    if (!perms?.['assistant:chat']) {
      return { allowed: false, reason: 'Insufficient permissions' };
    }

    return { allowed: true };
  }
}
