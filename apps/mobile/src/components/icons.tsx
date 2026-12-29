/**
 * Every icon in Inko, from Phosphor (MIT): one drawing style, 1.5 px lines at 24 px.
 *
 * The names are the ones the screens already use. A name ending in "-outline" is
 * the line drawing; one without it is filled, which marks what is chosen or done,
 * such as the open tab. A new icon needs a line here; TypeScript says so.
 *
 * Each icon is imported from its own file, so the website loads only these.
 */
import type { IconProps } from "phosphor-react-native";
import type { ComponentType } from "react";
import { ArrowRightIcon } from "phosphor-react-native/src/icons/ArrowRight";
import { ArrowUpIcon } from "phosphor-react-native/src/icons/ArrowUp";
import { ArrowsClockwiseIcon } from "phosphor-react-native/src/icons/ArrowsClockwise";
import { ArrowsOutIcon } from "phosphor-react-native/src/icons/ArrowsOut";
import { BackspaceIcon } from "phosphor-react-native/src/icons/Backspace";
import { BandaidsIcon } from "phosphor-react-native/src/icons/Bandaids";
import { BarbellIcon } from "phosphor-react-native/src/icons/Barbell";
import { BellIcon } from "phosphor-react-native/src/icons/Bell";
import { CameraIcon } from "phosphor-react-native/src/icons/Camera";
import { CaretDownIcon } from "phosphor-react-native/src/icons/CaretDown";
import { CaretLeftIcon } from "phosphor-react-native/src/icons/CaretLeft";
import { CaretRightIcon } from "phosphor-react-native/src/icons/CaretRight";
import { ChartLineIcon } from "phosphor-react-native/src/icons/ChartLine";
import { ChartLineUpIcon } from "phosphor-react-native/src/icons/ChartLineUp";
import { ChatCircleIcon } from "phosphor-react-native/src/icons/ChatCircle";
import { ChatCircleDotsIcon } from "phosphor-react-native/src/icons/ChatCircleDots";
import { CheckIcon } from "phosphor-react-native/src/icons/Check";
import { CheckCircleIcon } from "phosphor-react-native/src/icons/CheckCircle";
import { CircleHalfIcon } from "phosphor-react-native/src/icons/CircleHalf";
import { ClipboardTextIcon } from "phosphor-react-native/src/icons/ClipboardText";
import { ClockIcon } from "phosphor-react-native/src/icons/Clock";
import { CloudIcon } from "phosphor-react-native/src/icons/Cloud";
import { DotsThreeIcon } from "phosphor-react-native/src/icons/DotsThree";
import { DownloadSimpleIcon } from "phosphor-react-native/src/icons/DownloadSimple";
import { FileTextIcon } from "phosphor-react-native/src/icons/FileText";
import { FlagIcon } from "phosphor-react-native/src/icons/Flag";
import { HeadphonesIcon } from "phosphor-react-native/src/icons/Headphones";
import { HouseIcon } from "phosphor-react-native/src/icons/House";
import { ImageIcon } from "phosphor-react-native/src/icons/Image";
import { ImagesIcon } from "phosphor-react-native/src/icons/Images";
import { InfoIcon } from "phosphor-react-native/src/icons/Info";
import { LightningIcon } from "phosphor-react-native/src/icons/Lightning";
import { ListBulletsIcon } from "phosphor-react-native/src/icons/ListBullets";
import { MagnifyingGlassIcon } from "phosphor-react-native/src/icons/MagnifyingGlass";
import { MicrophoneIcon } from "phosphor-react-native/src/icons/Microphone";
import { MinusIcon } from "phosphor-react-native/src/icons/Minus";
import { MoonIcon } from "phosphor-react-native/src/icons/Moon";
import { PaletteIcon } from "phosphor-react-native/src/icons/Palette";
import { PaperPlaneRightIcon } from "phosphor-react-native/src/icons/PaperPlaneRight";
import { PencilSimpleIcon } from "phosphor-react-native/src/icons/PencilSimple";
import { PlayIcon } from "phosphor-react-native/src/icons/Play";
import { PlayCircleIcon } from "phosphor-react-native/src/icons/PlayCircle";
import { PlusIcon } from "phosphor-react-native/src/icons/Plus";
import { PlusCircleIcon } from "phosphor-react-native/src/icons/PlusCircle";
import { QuestionIcon } from "phosphor-react-native/src/icons/Question";
import { ShareNetworkIcon } from "phosphor-react-native/src/icons/ShareNetwork";
import { ShieldCheckIcon } from "phosphor-react-native/src/icons/ShieldCheck";
import { SignOutIcon } from "phosphor-react-native/src/icons/SignOut";
import { SkipForwardIcon } from "phosphor-react-native/src/icons/SkipForward";
import { SpeakerHighIcon } from "phosphor-react-native/src/icons/SpeakerHigh";
import { SquaresFourIcon } from "phosphor-react-native/src/icons/SquaresFour";
import { StackIcon } from "phosphor-react-native/src/icons/Stack";
import { SunIcon } from "phosphor-react-native/src/icons/Sun";
import { TimerIcon } from "phosphor-react-native/src/icons/Timer";
import { TranslateIcon } from "phosphor-react-native/src/icons/Translate";
import { TrashIcon } from "phosphor-react-native/src/icons/Trash";
import { TrophyIcon } from "phosphor-react-native/src/icons/Trophy";
import { UserIcon } from "phosphor-react-native/src/icons/User";
import { UserCircleIcon } from "phosphor-react-native/src/icons/UserCircle";
import { UserPlusIcon } from "phosphor-react-native/src/icons/UserPlus";
import { UsersThreeIcon } from "phosphor-react-native/src/icons/UsersThree";
import { WarningIcon } from "phosphor-react-native/src/icons/Warning";
import { WarningCircleIcon } from "phosphor-react-native/src/icons/WarningCircle";
import { WhatsappLogoIcon } from "phosphor-react-native/src/icons/WhatsappLogo";
import { XIcon } from "phosphor-react-native/src/icons/X";
import { XLogoIcon } from "phosphor-react-native/src/icons/XLogo";

import { CircleIcon } from "phosphor-react-native/src/icons/Circle";
import { CopyIcon } from "phosphor-react-native/src/icons/Copy";
import { EyeIcon } from "phosphor-react-native/src/icons/Eye";
import { EyeSlashIcon } from "phosphor-react-native/src/icons/EyeSlash";
import { HeartIcon } from "phosphor-react-native/src/icons/Heart";
import { StopIcon } from "phosphor-react-native/src/icons/Stop";
import { PawPrintIcon } from "phosphor-react-native/src/icons/PawPrint";
import { FilmStripIcon } from "phosphor-react-native/src/icons/FilmStrip";
import { ForkKnifeIcon } from "phosphor-react-native/src/icons/ForkKnife";
import { VideoCameraIcon } from "phosphor-react-native/src/icons/VideoCamera";
import { ArrowClockwiseIcon } from "phosphor-react-native/src/icons/ArrowClockwise";
import { PauseIcon } from "phosphor-react-native/src/icons/Pause";

const ICONS = {
  "chevron-forward": [CaretRightIcon, false],
  "chevron-back": [CaretLeftIcon, false],
  "chevron-down": [CaretDownIcon, false],
  "close": [XIcon, false],
  "checkmark": [CheckIcon, false],
  "checkmark-circle": [CheckCircleIcon, true],
  "add": [PlusIcon, false],
  "add-circle-outline": [PlusCircleIcon, false],
  "remove": [MinusIcon, false],
  "play": [PlayIcon, true],
  "play-circle-outline": [PlayCircleIcon, false],
  "play-skip-forward": [SkipForwardIcon, true],
  "search": [MagnifyingGlassIcon, false],
  "headset": [HeadphonesIcon, false],
  "mic": [MicrophoneIcon, true],
  "alert-circle-outline": [WarningCircleIcon, false],
  "warning-outline": [WarningIcon, false],
  "trophy": [TrophyIcon, true],
  "trophy-outline": [TrophyIcon, false],
  "trash-outline": [TrashIcon, false],
  "chatbubble-ellipses-outline": [ChatCircleDotsIcon, false],
  "chatbubble-outline": [ChatCircleIcon, false],
  "timer-outline": [TimerIcon, false],
  "time-outline": [ClockIcon, false],
  "language": [TranslateIcon, false],
  "information-circle-outline": [InfoIcon, false],
  "images-outline": [ImagesIcon, false],
  "image-outline": [ImageIcon, false],
  "help-circle-outline": [QuestionIcon, false],
  "flag-outline": [FlagIcon, false],
  "expand-outline": [ArrowsOutIcon, false],
  "ellipsis-horizontal": [DotsThreeIcon, false],
  "document-text-outline": [FileTextIcon, false],
  "create-outline": [PencilSimpleIcon, false],
  "camera-outline": [CameraIcon, false],
  "backspace-outline": [BackspaceIcon, false],
  "arrow-up": [ArrowUpIcon, false],
  "arrow-forward": [ArrowRightIcon, false],
  "albums-outline": [SquaresFourIcon, false],
  "analytics-outline": [ChartLineIcon, false],
  "bandage-outline": [BandaidsIcon, false],
  "barbell": [BarbellIcon, true],
  "barbell-outline": [BarbellIcon, false],
  "clipboard-outline": [ClipboardTextIcon, false],
  "cloud-outline": [CloudIcon, false],
  "color-palette-outline": [PaletteIcon, false],
  "contrast": [CircleHalfIcon, true],
  "download-outline": [DownloadSimpleIcon, false],
  "flash-outline": [LightningIcon, false],
  "home": [HouseIcon, true],
  "home-outline": [HouseIcon, false],
  "layers-outline": [StackIcon, false],
  "list-outline": [ListBulletsIcon, false],
  "log-out-outline": [SignOutIcon, false],
  "logo-whatsapp": [WhatsappLogoIcon, false],
  "logo-x": [XLogoIcon, false],
  "moon": [MoonIcon, true],
  "notifications-outline": [BellIcon, false],
  "people": [UsersThreeIcon, true],
  "people-outline": [UsersThreeIcon, false],
  "person": [UserIcon, true],
  "person-outline": [UserIcon, false],
  "person-add-outline": [UserPlusIcon, false],
  "person-circle-outline": [UserCircleIcon, false],
  "send-outline": [PaperPlaneRightIcon, false],
  "share-social-outline": [ShareNetworkIcon, false],
  "shield-checkmark-outline": [ShieldCheckIcon, false],
  "stats-chart": [ChartLineUpIcon, true],
  "stats-chart-outline": [ChartLineUpIcon, false],
  "sunny": [SunIcon, true],
  "sync-outline": [ArrowsClockwiseIcon, false],
  "volume-medium-outline": [SpeakerHighIcon, false],
  "eye-outline": [EyeIcon, false],
  "eye-off-outline": [EyeSlashIcon, false],
  "ellipse-outline": [CircleIcon, false],
  "stop": [StopIcon, true],
  "heart": [HeartIcon, true],
  "heart-outline": [HeartIcon, false],
  "copy-outline": [CopyIcon, false],
  "volume-high": [SpeakerHighIcon, true],
  "help-circle": [QuestionIcon, true],
  "alert-circle": [WarningCircleIcon, true],
  "sunny-outline": [SunIcon, false],
  "moon-outline": [MoonIcon, false],
  "paw-outline": [PawPrintIcon, false],
  "film-outline": [FilmStripIcon, false],
  "restaurant-outline": [ForkKnifeIcon, false],
  "play-circle": [PlayCircleIcon, true],
  "videocam-outline": [VideoCameraIcon, false],
  "refresh": [ArrowClockwiseIcon, false],
  "pause": [PauseIcon, true],
} satisfies Record<string, [ComponentType<IconProps>, boolean]>;

export type IconName = keyof typeof ICONS;

export function drawIcon(name: IconName, size: number, color: string) {
  const [Drawing, filled] = ICONS[name];
  return <Drawing size={size} color={color} weight={filled ? "fill" : "regular"} />;
}
