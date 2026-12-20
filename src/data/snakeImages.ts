import { ImageSourcePropType } from 'react-native';
import { SnakeSpecies } from '../types';

export const SNAKE_IMAGES: Record<SnakeSpecies['imageKey'], ImageSourcePropType> = {
  spectacled_cobra: require('../../assets/snakes/spectacled_cobra.jpg'),
  russells_viper: require('../../assets/snakes/russells_viper.jpg'),
  common_krait: require('../../assets/snakes/common_krait.jpg'),
  saw_scaled_viper: require('../../assets/snakes/saw_scaled_viper.jpg'),
  indian_rat_snake: require('../../assets/snakes/indian_rat_snake.jpg'),
  checkered_keelback: require('../../assets/snakes/checkered_keelback.jpg'),
};
