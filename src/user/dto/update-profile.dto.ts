import {
  IsOptional,
  IsDateString,
  IsNumber,
  IsArray,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  displayName?: string;

  @IsOptional()
  @IsDateString()
  birthday?: string;

  @IsOptional()
  @IsNumber()
  height?: number;

  @IsOptional()
  @IsNumber()
  weight?: number;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150000, { message: 'Image base64 is too large (max 100kb)' })
  image?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  interests?: string[];
}