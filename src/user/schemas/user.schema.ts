import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class User extends Document {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop({ required: true })
  password: string;

  @Prop()
  birthday?: Date;

  @Prop()
  age?: number;

  @Prop()
  horoscope?: string;

  @Prop()
  zodiac?: string;

  @Prop()
  height?: number;

  @Prop()
  weight?: number;

  @Prop()
  gender?: string;

  @Prop() 
  image?: string;

  @Prop({ type: [String], default: [] })
  interests?: string[];

}

export const UserSchema = SchemaFactory.createForClass(User);
