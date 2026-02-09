import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from './schemas/user.schema';
import { UpdateProfileDto } from './dto/update-profile.dto';

import { calculateAge } from '../common/helpers/age.helper';
import { getHoroscope } from '../common/helpers/horoscope.helper';
import { getChineseZodiac } from '../common/helpers/chinese-zodiac.helper';

@Injectable()
export class UserService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) { }

  async getMyProfile(userId: string) {
    const user = await this.userModel
      .findById(userId)
      .select('-password');

    if (!user) {
      throw new NotFoundException({
        status: 404,
        data: null,
        message: 'User not found',
        error: 'NotFound',
      });
    }

    return {
      status: 200,
      data: user,
      message: 'Profile retrieved successfully',
      error: null,
    };
  }

async updateProfile(userId: string, dto: UpdateProfileDto) {
  const user = await this.userModel.findById(userId);
  
  if (!user) {
    throw new NotFoundException({
      status: 404,
      data: null,
      message: 'User not found',
      error: 'NotFound',
    });
  }

  if (dto.displayName !== undefined) user.name = dto.displayName;
  if (dto.gender !== undefined) user.gender = dto.gender;

  if (dto.image !== undefined) {
    user.image = dto.image;
  }

  if (dto.birthday) {
    const birthday = new Date(dto.birthday);
    if (isNaN(birthday.getTime())) {
      throw new BadRequestException({
        status: 400,
        data: null,
        message: 'Invalid birthday format',
        error: 'InvalidBirthday',
      });
    }

    user.birthday = birthday;
    user.age = calculateAge(birthday);
    user.horoscope = getHoroscope(
      birthday.getDate(),
      birthday.getMonth() + 1,
    );
    user.zodiac = getChineseZodiac(birthday);
  }


  if (dto.height !== undefined) user.height = dto.height;
  if (dto.weight !== undefined) user.weight = dto.weight;
  if (dto.interests !== undefined) user.interests = dto.interests;

  await user.save();

  const result = user.toObject();
  delete result.password; 

  return {
    status: 200,
    data: result,
    message: 'Profile updated successfully',
    error: null,
  };
}

async getDiscovery(userId: string) {
  const users = await this.userModel
    .find({ _id: { $ne: userId } }) 
    .select('name age birthday horoscope zodiac interests image gender')
    .limit(20)
    .exec();

  return {
    status: 200,
    data: users,
    message: 'Discovery users retrieved successfully',
    error: null,
  };
}

async getUserById(userId: string) {
  const user = await this.userModel
    .findById(userId)
    .select('name image age gender interests horoscope zodiac'); 

  if (!user) {
    throw new NotFoundException({
      status: 404,
      message: 'User not found',
      error: 'NotFound',
    });
  }

  return {
    status: 200,
    data: user,
    message: 'User profile retrieved successfully',
    error: null,
  };
}
}
