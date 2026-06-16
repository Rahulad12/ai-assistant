import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateConversationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  assistantId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;
}
