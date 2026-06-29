import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class AssignDocumentDto {
  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  assistantId: string;
}
