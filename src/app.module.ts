import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { AiModule } from './modules/ai/ai.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { SecurityModule } from './modules/security/security.module';
import { AssistantsModule } from './modules/assistants/assistants.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { RagModule } from './modules/rag/rag.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    DatabaseModule,
    AiModule,
    OrganizationsModule,
    SecurityModule,
    ConversationsModule,
    AssistantsModule,
    DocumentsModule,
    RagModule,
  ],
})
export class AppModule {}
