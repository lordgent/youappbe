import { Injectable, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { User } from '../user/schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    try {
      const userExists = await this.userModel.findOne({ email: dto.email });
      if (userExists)
        return {
          status: HttpStatus.BAD_REQUEST,
          data: null,
          message: 'The email address is already in use.',
          error: 'EmailConflict',
        };

      const hashedPassword = await bcrypt.hash(dto.password, 10);

      const user = await this.userModel.create({
        name: dto.name,
        email: dto.email,
        password: hashedPassword,
      });

      return {
        status: HttpStatus.CREATED,
        data: { userId: user._id, name: user.name, email: user.email },
        message: 'User registration successful.',
        error: null,
      };
    } catch (err) {
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'Failed to register the user.',
        error: err.message,
      };
    }
  }

  async login(dto: LoginDto) {
    try {
      const user = await this.userModel.findOne({ email: dto.email });
      if (!user)
        return {
          status: HttpStatus.UNAUTHORIZED,
          data: null,
          message: 'Invalid email or password.',
          error: 'UserNotFound',
        };

      const isMatch = await bcrypt.compare(dto.password, user.password);
      if (!isMatch)
        return {
          status: HttpStatus.UNAUTHORIZED,
          data: null,
          message: 'Invalid email or password.',
          error: 'InvalidCredentials',
        };

      const payload = { sub: user._id, email: user.email };
      const token = this.jwtService.sign(payload);

      return {
        status: HttpStatus.OK,
        data: { access_token: token },
        message: 'Login successful.',
        error: null,
      };
    } catch (err) {
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'Failed to process login.',
        error: err.message,
      };
    }
  }

  async validateUser(userId: string) {
    try {
      const user = await this.userModel.findById(userId).select('-password');
      if (!user)
        return {
          status: HttpStatus.NOT_FOUND,
          data: null,
          message: 'User not found.',
          error: 'NotFound',
        };

      return {
        status: HttpStatus.OK,
        data: user,
        message: 'User validation successful.',
        error: null,
      };
    } catch (err) {
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        data: null,
        message: 'Failed to validate the user.',
        error: err.message,
      };
    }
  }
}
