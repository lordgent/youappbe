import {
  Controller,
  Get,
  Patch,
  Body,
  Req,
  UseGuards,
  Param,
} from '@nestjs/common';
import { UserService } from './user.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AuthGuard } from '@nestjs/passport';

@Controller('users')
@UseGuards(AuthGuard('jwt'))
export class UserController {
  constructor(private readonly usersService: UserService) { }

  @Get('me')
  getMyProfile(@Req() req) {
    return this.usersService.getMyProfile(req.user.userId);
  }

  @Get('discovery')
  async getDiscovery(@Req() req) {
    return this.usersService.getDiscovery(req.user.userId);
  }

  @Get(':id')
  async getUserProfile(@Param('id') id: string) {
    return this.usersService.getUserById(id);
  }

  @Patch('me')
  updateMyProfile(
    @Req() req,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(req.user.userId, dto);
  }
}