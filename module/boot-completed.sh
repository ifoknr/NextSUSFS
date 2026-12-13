#!/bin/bash
# shellcheck disable=SC2154
MODDIR=${0%/*}
KSU_BIN=/data/adb/ksud
KSU_MODULES_DIR=/data/adb/modules
SUSFS_BIN=/data/adb/ksu/bin/susfs
PERSISTENT_DIR=/data/adb/nextsusfs
DEST_BIN_DIR=/data/adb/ksu/bin
CUSTOM_ROM_NAMES="lineage|infinity|evolution|crdroid|mistos|axion|pixelos|rising|lunaris|halcyon|havoc|alphadroid|bliss|calyx|derpfest|graphene|lmodroid|lumine|matrixx|clover|yaap|aospa"

# Load utils
[[ -e "${MODDIR}/utils.sh" ]] && source "${MODDIR}/utils.sh"
# Load config
[[ -e "${PERSISTENT_DIR}/config.sh" ]] && source "${PERSISTENT_DIR}/config.sh"

# INFO: Boot-loop protection (Safe Mode). Reaching boot-completed means this boot
#         succeeded. If post-fs-data had hit the attempt limit it skipped all hiding this
#         boot; detect that here (counter still at/above the limit), write the status the
#         WebUI reads, keep the marker so the user is warned, and stop before doing any
#         hiding of our own. A normal boot falls through and clears the marker at the end.
SAFE_MODE_LIMIT=3
boot_attempts=$(cat "${PERSISTENT_DIR}/boot_attempts" 2>/dev/null)
case "${boot_attempts}" in '' | *[!0-9]*) boot_attempts=0 ;; esac
if [[ "${boot_attempts}" -ge "${SAFE_MODE_LIMIT}" ]]; then
	echo 0 > "${PERSISTENT_DIR}/boot_attempts"
	update_config_date
	susfs_version=$(${SUSFS_BIN} show version 2>/dev/null)
	kernel_version=$(cat /proc/version | awk '{print $3}' | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+')
	${KSU_BIN} module config set override.description "[Status: Safe Mode ⚠️ hiding skipped | Kernel: ${kernel_version} | SuSFS: ${susfs_version:-none}] NextSUSFS" 2>/dev/null
	if [[ "${susfs_version}" == "v2"* ]]; then
		echo "working" > "${PERSISTENT_DIR}/status"
		echo "ok" > "${PERSISTENT_DIR}/kernel_state"
	elif [[ "${susfs_version}" == "v1"* ]]; then
		echo "old" > "${PERSISTENT_DIR}/status"
		echo "old" > "${PERSISTENT_DIR}/kernel_state"
	else
		echo "no_kernel" > "${PERSISTENT_DIR}/status"
		echo "no_kernel" > "${PERSISTENT_DIR}/kernel_state"
	fi
	exit 0
fi

# Boot-loop protection: reaching boot-completed means this boot succeeded, so clear the
# attempt counter and any stale Safe Mode marker now. Doing it at the end meant waiting for
# the first unlock (storage wait below), so two reboots without unlocking tripped Safe Mode.
echo 0 > "${PERSISTENT_DIR}/boot_attempts"
rm -f "${PERSISTENT_DIR}/safe_mode"

# Update Description
susfs_total_features=10
susfs_variant=$(${SUSFS_BIN} show variant 2>/dev/null)
susfs_version=$(${SUSFS_BIN} show version 2>/dev/null)
susfs_features_number=$(${SUSFS_BIN} show enabled_features 2>/dev/null | wc -l)
kernel_version=$(cat /proc/version | awk '{print $3}' | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+')
if [[ "${susfs_version}" == "v2"* ]]; then
	status="Active ✅"
elif [[ "${susfs_version}" == "v1"* ]]; then
	status="Old SuSFS ⚠️"
else
	status="No SuSFS in kernel ❌"
fi
${KSU_BIN} module config set override.description "[Status: ${status} | Kernel: ${kernel_version} | SuSFS: ${susfs_version:-none}${susfs_variant:+ (${susfs_variant})} | Features: ${susfs_features_number}/${susfs_total_features}] NextSUSFS"

# No SuSFS in this kernel: make the SuSFS calls below no-ops (see post-fs-data.sh).
[[ -z "${susfs_version}" ]] && SUSFS_BIN=false

# SU Compat
if [[ "${config_su_compat}" == "1" ]]; then
	${KSU_BIN} feature set su_compat 1
elif [[ "${config_su_compat}" == "0" ]]; then
	${KSU_BIN} feature set su_compat 0
fi

# Kernel Umount
# INFO: NextZygisk turns KernelSU's kernel umount off when it starts and unmounts for
#         apps itself (including our "Unmounted for apps" list). Turning it back on here
#         made both unmount the same apps on every launch, so leave it to NextZygisk.
if [[ -d "${KSU_MODULES_DIR}/rezygisk" ]] && [[ ! -e "${KSU_MODULES_DIR}/rezygisk/disable" ]] && [[ ! -e "${KSU_MODULES_DIR}/rezygisk/remove" ]]; then
	[[ "${config_brene_logs}" == "1" ]] && echo "kernel_umount: left to NextZygisk" >> "${PERSISTENT_DIR}/log.txt"
elif [[ "${config_kernel_umount}" == "1" ]]; then
	${KSU_BIN} feature set kernel_umount 1
elif [[ "${config_kernel_umount}" == "0" ]]; then
	${KSU_BIN} feature set kernel_umount 0
fi

# Hide SELinux modification
if [[ "${config_selinux_hide}" == "1" ]]; then
	${KSU_BIN} feature set selinux_hide 1
elif [[ "${config_selinux_hide}" == "0" ]]; then
	${KSU_BIN} feature set selinux_hide 0
fi

${KSU_BIN} feature save

# Developer Options
if [[ "${config_developer_options}" == "1" ]]; then
	settings put global development_settings_enabled 1
elif [[ "${config_developer_options}" == "0" ]]; then
	settings put global development_settings_enabled 0
fi

# USB Debugging
if [[ "${config_usb_debugging}" == "1" ]]; then
	settings put global adb_enabled 1
elif [[ "${config_usb_debugging}" == "0" ]]; then
	settings put global adb_enabled 0
fi

# Wireless Debugging
if [[ "${config_wireless_debugging}" == "1" ]]; then
	settings put global adb_wifi_enabled 1
elif [[ "${config_wireless_debugging}" == "0" ]]; then
	settings put global adb_wifi_enabled 0
fi

# Disable Child Process Restrictions
if [[ "${config_disable_child_process_restrictions}" == "1" ]]; then
	resetprop_n persist.sys.fflag.override.settings_enable_monitor_phantom_procs false
fi

# Max Saturation
if [[ "${config_saturation}" == "1" ]]; then
	service call SurfaceFlinger 1022 f 2.0
fi

# Show Refresh Rate
if [[ "${config_show_refresh_rate}" == "1" ]]; then
	service call SurfaceFlinger 1034 i32 1
fi

# Shrink the logcat buffer to 64KiB to save CPU and battery (BRENE v0.0.77 dropped the logd size prop)
if [[ "${config_shrink_buffer_size}" == "1" ]]; then
	logcat -G 64K
fi

# SELinux Enforcing
if [[ "${config_selinux}" == "1" ]]; then
	[[ "$(getenforce)" != "Enforcing" ]] && setenforce 1
fi

# Hide Vector Injection (Xposed Framework)
if [[ "${config_hide_vector_injection}" == "1" ]]; then
	brene_sus_map "/data/adb/modules/zygisk_vector/zygisk/arm64-v8a.so"
	brene_sus_map "/data/adb/modules/zygisk_vector/zygisk/armeabi-v7a.so"
fi

# Spoof /system/lib64/libstagefright.so
if [[ "${config_spoof_libstagefright}" == "1" ]]; then
	path=/system/lib64/libstagefright.so
	file_name=$(basename "${path}")
	fake_file_path="${PERSISTENT_DIR}/fake_files/${file_name}"

	[[ ! -d "${PERSISTENT_DIR}/fake_files" ]] && mkdir -p "${PERSISTENT_DIR}/fake_files"
	[[ ! -f "${fake_file_path}" ]] && {
		touch "${fake_file_path}"
	}

	brene_open_redirect "${path}" "${fake_file_path}" '3'
fi

# Root markers that root tools inject into init .rc files (magisk/ksu service lines,
# resetprop exec lines, SELinux magisk/zygisk domains). Stripping them hides the root
# footprint a scanner looks for in readable .rc files.
ROOT_RC_MARKERS="magisk|resetprop|zygisk|ksud|\bksu\b|u:r:magisk|u:r:su:|/data/adb/|post-fs-data\.sh|service\.adb\.root"

# Hide ROM strings in policy files
if [[ "${config_hide_lineage_strings}" == "1" ]]; then
	# Strip every known ROM name from sepolicy, file_contexts and .rc files, so a scanner
	# that counts "lineage" markers finds none, while the files still look real to apps.
	# Always the full list, not the detected brand: most custom ROMs are LineageOS forks and
	# inherit "lineage" markers, so a crDroid/Evolution device still has "lineage" in sepolicy.
	strip_names="${CUSTOM_ROM_NAMES}"

	find /system /system_ext /vendor /product \( -iname "*sepolicy.cil" -o -iname "*file_contexts" \) | while read -r path; do
		brene_clean_redirect "${path}" "${strip_names}"
	done

	# Updater.xml only exists on the ROM; an empty copy is fine here (no stock equivalent).
	path=/system_ext/etc/permissions/Updater.xml
	if [[ -e "${path}" ]]; then
		fake_file_path="${PERSISTENT_DIR}/fake_files/Updater.xml"
		[[ ! -d "${PERSISTENT_DIR}/fake_files" ]] && mkdir -p "${PERSISTENT_DIR}/fake_files"
		[[ ! -f "${fake_file_path}" ]] && touch "${fake_file_path}"
		brene_open_redirect "${path}" "${fake_file_path}" '3'
	fi
fi

# Hide traces in init .rc files (ROM name and/or root markers). Both toggles target .rc
# files, so build one combined pattern and redirect each file once, to avoid two options
# fighting over the same redirect.
rc_pattern=""
if [[ "${config_hide_lineage_strings}" == "1" ]]; then
	rc_pattern="${CUSTOM_ROM_NAMES}"
fi
if [[ "${config_hide_root_rc_lines}" == "1" ]]; then
	rc_pattern="${rc_pattern:+${rc_pattern}|}${ROOT_RC_MARKERS}"
fi
if [[ -n "${rc_pattern}" ]]; then
	find /system /system_ext /vendor /product -iname "*.rc" | while read -r path; do
		brene_clean_redirect "${path}" "${rc_pattern}"
	done
fi

#### Hide some sus paths, effective only for processes that are marked umounted with uid >= 10000 ####
## First we need to wait until files are accessible in /storage/emulated/0/Android ##
until [[ -e "/storage/emulated/0/Android" ]]; do sleep 1; done

## System Property Spoofing
# Spoof System Properties
if [[ "${config_spoof_system_properties}" == "1" ]]; then
	spoof_system_properties

	# Set after vold has settled, so the encrypted-state transition still reaches the
	# vendor init triggers that wait on it. Setting this early (post-fs-data) breaks boot
	# on some devices. (from BRENE #61)
	if_prop_exits_resetprop_n "ro.crypto.state" "encrypted"
fi
# Spoof Fingerprint Properties
# (skipped when "Clean build identity" already rewrote the fingerprints at post-fs-data)
if [[ "${config_spoof_fingerprint_properties}" == "1" ]] && ! { [[ "${config_clean_build_identity}" == "1" ]] && grep -q '^type=custom' "${ROM_TYPE_FILE}" 2>/dev/null; }; then
	spoof_fingerprint_properties
fi
# Spoof UTC Properties
if [[ "${config_spoof_utc_properties}" == "1" ]]; then
	spoof_utc_properties
fi
# Spoof Date Properties
if [[ "${config_spoof_date_properties}" == "1" ]]; then
	spoof_date_properties
fi
# Spoof OS Security Patch Level Property
if [[ "${config_spoof_os_security_patch_level_property}" == "1" ]]; then
	spoof_os_security_patch_level_property
fi
# Spoof Vendor Security Patch Level Property
if [[ "${config_spoof_vendor_security_patch_level_property}" == "1" ]]; then
	spoof_vendor_security_patch_level_property
fi
# Spoof System Properties Every Minute
if [[ "${config_spoof_system_properties_repeat}" == "1" ]]; then
	while true; do
		sleep 60
		spoof_system_properties
	done &
fi

## Remove the '..5.u.S' leftover ##
## THe reason why this sus file is created is because users have grant the MANAGE_EXTERNAL_STORAGE permission for the apps that detecting sus files in /storage/emulated/0, or in /storage/emulated/0/Android/data where the apps are exploiting the unicode bugs to create files arbitrary.
## susfs redirects the sus path to a supposed not-existing path named '..5.u.S', and this is the only way to settle the cross check of returned errno from various syscalls, but one disadvantage is that if the path itself can be written/created by the app (MANAGE_EXTERNAL_STORAGE granted), then it is futile to hide it, but at least here we automatically delete them on each boot.
## The best practise is to revoke MANAGE_EXTERNAL_STORAGE permission for all third party apps.
# [ -e "/storage/emulated/0/..5.u.S" ] && rm -rf "/storage/emulated/0/..5.u.S"
# [ -e "/storage/emulated/0/Android/data/..5.u.S" ] && rm -rf "/storage/emulated/0/Android/data/..5.u.S"
# [ -e "/storage/emulated/0/Android/media/..5.u.S" ] && rm -rf "/storage/emulated/0/Android/media/..5.u.S"

# Remove "..5.u.S"
TARGET="..5.u.S"
TARGET1="/storage/emulated/0/${TARGET}"
TARGET2="/storage/emulated/0/Android/data/${TARGET}"
TARGET3="/storage/emulated/0/Android/media/${TARGET}"
TARGET4="/storage/emulated/0/Android/obb/${TARGET}"
rm -rf "${TARGET1}" "${TARGET2}" "${TARGET3}" "${TARGET4}"
inotifyd "${MODDIR}/inotify.sh" /storage/emulated/0:n &

# Hide the root manager's leftover storage folders (KernelSU / KernelSU-Next / APatch).
# Removed once now and kept clean by inotifyd watchers on each Android/* folder.
if [[ "${config_hide_ksu_directories}" == "1" ]]; then
	sh "${MODDIR}/remove_ksu_directory.sh"
	inotifyd "${MODDIR}/remove_ksu_directory.sh" /storage/emulated/0/Android/data:n &
	inotifyd "${MODDIR}/remove_ksu_directory.sh" /storage/emulated/0/Android/media:n &
	inotifyd "${MODDIR}/remove_ksu_directory.sh" /storage/emulated/0/Android/obb:n &
fi

# Remove suspicious directories in /sdcard/Android/[data | media | obb]
if [[ -e "${PERSISTENT_DIR}/remove_sus_dir_sdcard_android_data_media_obb.txt" ]]; then
	sh "${MODDIR}/remove_sus_dir.sh"
	inotifyd "${MODDIR}/remove_sus_dir.sh" /storage/emulated/0/Android/data:n &
	inotifyd "${MODDIR}/remove_sus_dir.sh" /storage/emulated/0/Android/media:n &
	inotifyd "${MODDIR}/remove_sus_dir.sh" /storage/emulated/0/Android/obb:n &
fi

## For paths that are frequently modified, we can add them via 'add_sus_path_loop' ##
## Be reminded that without HMA's vold app data enabled, added sus_paths are still vulnerable to zwc exploit, so in this case users also have to add its underlying path as well ##

# Paths Hiding

# Hide Custom Recovery Paths
if [[ "${config_hide_custom_recovery}" == "1" ]]; then
	if [[ "${config_brene_logs}" == "1" ]]; then
		{
			echo ""
			echo "##########################"
			echo "Hide Custom Recovery Paths"
			echo "##########################"
		} >> "${PERSISTENT_DIR}/logs.txt"
	fi

	[[ -e "/storage/emulated/0/Fox" ]] && brene_sus_path_loop "/storage/emulated/0/Fox"
	[[ -e "/storage/emulated/0/TWRP" ]] && brene_sus_path_loop "/storage/emulated/0/TWRP"
	[[ -e "/data/recovery" ]] && brene_sus_path_loop "/data/recovery"
	[[ -e "/vendor/bin/install-recovery.sh" ]] && brene_sus_path_loop "/vendor/bin/install-recovery.sh"
	[[ -e "/system/bin/install-recovery.sh" ]] && brene_sus_path_loop "/system/bin/install-recovery.sh"
fi

# Hide non-standard /sdcard paths
if [[ "${config_paths_hiding__non_standard_sdcard}" == "1" ]]; then
	if [[ "${config_brene_logs}" == "1" ]]; then
		{
			echo ""
			echo "###############################"
			echo "Hide non-standard /sdcard paths"
			echo "###############################"
		} >> "${PERSISTENT_DIR}/logs.txt"
	fi

	EXCEPTIONS_FILE="${PERSISTENT_DIR}/hide_non_standard_sdcard_paths_exceptions.txt"
	STANDARD_PATHS="Alarms Android Audiobooks DCIM Documents Download Movies Music Notifications Pictures Podcasts Recordings Ringtones"

	for i in /storage/emulated/0/*; do
		pass=0
		for x in ${STANDARD_PATHS}; do
			if [[ "/storage/emulated/0/${x}" == "${i}" ]]; then
				pass=1
				break
			fi
		done

		[[ "${pass}" == "1" ]] && continue

		is_excluded() {
			[ -f "${EXCEPTIONS_FILE}" ] || return 1

			local target="$1"
			local line

			while IFS= read -r line || [ -n "$line" ]; do
				# Skip empty lines or comments
				[[ -z "${line// /}" || "${line// /}" == "#"* ]] && continue

				# shellcheck disable=SC2254
				case "$target" in
					$line)
						return 0
						;;
				esac
			done < "$EXCEPTIONS_FILE"

			return 1
		}

		name=$(basename "${i}")
		if is_excluded "$name"; then
			continue
		fi

		brene_sus_path_loop "${i}"
	done
fi

# Hide non-standard /sdcard/Android paths
if [[ "${config_paths_hiding__non_standard_sdcard_android}" == "1" ]]; then
	if [[ "${config_brene_logs}" == "1" ]]; then
		{
			echo ""
			echo "#######################################"
			echo "Hide non-standard /sdcard/Android paths"
			echo "#######################################"
		} >> "${PERSISTENT_DIR}/logs.txt"
	fi

	STANDARD_PATHS="data media obb"
	for i in /storage/emulated/0/Android/*; do
		pass=0
		for x in ${STANDARD_PATHS}; do
			if [[ "/storage/emulated/0/Android/${x}" == "${i}" ]]; then
				pass=1
				break
			fi
		done

		[[ "${pass}" == "1" ]] && continue

		brene_sus_path_loop "${i}"
	done
fi

# /data/local/tmp
if [[ "${config_paths_hiding__data_local_tmp}" == "1" ]]; then
	if [[ "${config_brene_logs}" == "1" ]]; then
		{
			echo ""
			echo "###############"
			echo "/data/local/tmp"
			echo "###############"
		} >> "${PERSISTENT_DIR}/logs.txt"
	fi

	for i in /data/local/tmp/*; do
		[ -e "${i}" ] || continue

		EXCEPTIONS_FILE="${PERSISTENT_DIR}/hide_data_local_tmp_exceptions.txt"
		name=$(basename "${i}")

		is_excluded() {
			[ -f "${EXCEPTIONS_FILE}" ] || return 1

			local target="$1"
			local line

			while IFS= read -r line || [ -n "$line" ]; do
				# Skip empty lines or comments
				[[ -z "${line// /}" || "${line// /}" == "#"* ]] && continue

				# shellcheck disable=SC2254
				case "$target" in
					$line)
						return 0
						;;
				esac
			done < "$EXCEPTIONS_FILE"

			return 1
		}

		if is_excluded "$name"; then
			continue
		fi

		brene_sus_path_loop "${i}"
	done
fi

# ──────────────────────────────────────────────────────────────────────────────
# NextSUSFS: hide the NextWheel / NextZygisk stack from the kernel automatically,
#   so the user does not have to add these paths by hand. Runs every boot and
#   skips anything that is not installed.
# ──────────────────────────────────────────────────────────────────────────────
NEXT_MODULES="treat_wheel rezygisk nextsusfs"
NEXT_DATA_DIRS="/data/adb/treat_wheel /data/adb/rezygisk /data/adb/nextzygisk /data/adb/nextsusfs"

for mod in ${NEXT_MODULES}; do
	mod_dir="/data/adb/modules/${mod}"
	[[ -d "${mod_dir}" ]] || continue
	brene_sus_path "${mod_dir}"
	brene_kernel_umount "${mod_dir}"
	# Hide the loaded zygisk libraries from process memory maps.
	if [[ -d "${mod_dir}/zygisk" ]]; then
		for so in "${mod_dir}"/zygisk/*.so; do
			[[ -e "${so}" ]] && brene_sus_map "${so}"
		done
	fi
done

for dir in ${NEXT_DATA_DIRS}; do
	[[ -e "${dir}" ]] && brene_sus_path "${dir}"
done

# Integrity and app-hiding modules the stack recommends (AlwaysStrong and
#   TEESimulator both ship as tricky_store). Hide their folders and libraries only:
#   no kernel umount here, because Play services may rely on what they set up.
for mod in tricky_store playintegrityfix TA_utl hma_oss_zygisk; do
	mod_dir="/data/adb/modules/${mod}"
	[[ -d "${mod_dir}" ]] || continue
	brene_sus_path "${mod_dir}"
	for so in "${mod_dir}"/zygisk/*.so; do
		[[ -e "${so}" ]] && brene_sus_map "${so}"
	done
done
[[ -e /data/adb/tricky_store ]] && brene_sus_path /data/adb/tricky_store

# Hide the Zygisk library of every other installed module from memory maps.
if [[ "${config_hide_all_zygisk_libs}" == "1" ]]; then
	for so in /data/adb/modules/*/zygisk/*.so; do
		[[ -e "${so}" ]] && brene_sus_map "${so}"
	done
fi

# Hide the whole /data/adb folder from apps (stock Android has no /data/adb).
if [[ "${config_hide_data_adb}" == "1" ]]; then
	brene_sus_path /data/adb
fi

# Hide the WebUI backup folder, so a backup cannot give the device away.
if [[ "${config_hide_backup_folder}" == "1" ]] && [[ -e /storage/emulated/0/Download/NextSUSFS ]]; then
	brene_sus_path_loop /storage/emulated/0/Download/NextSUSFS
fi

# Hide the susfs userspace tool and its aliases we dropped in the ksu bin dir.
for b in susfs sus ksu_susfs; do
	[[ -e "/data/adb/ksu/bin/${b}" ]] && brene_sus_path "/data/adb/ksu/bin/${b}"
done

# Load custom_sus_map.txt
if [[ -e "${PERSISTENT_DIR}/custom_sus_map.txt" ]]; then
	while IFS= read -r i; do
		# Skip empty lines or comments
		[[ -z "${i// /}" || "${i// /}" == "#"* ]] && continue

		brene_sus_map "${i}"
	done < "${PERSISTENT_DIR}/custom_sus_map.txt"
fi

# Load custom_sus_path.txt
if [[ -e "${PERSISTENT_DIR}/custom_sus_path.txt" ]]; then
	while IFS= read -r i; do
		# Skip empty lines or comments
		[[ -z "${i// /}" || "${i// /}" == "#"* ]] && continue

		brene_sus_path "${i}"
	done < "${PERSISTENT_DIR}/custom_sus_path.txt"
fi

# Load custom_sus_path_loop.txt
if [[ -e "${PERSISTENT_DIR}/custom_sus_path_loop.txt" ]]; then
	while IFS= read -r i; do
		# Skip empty lines or comments
		[[ -z "${i// /}" || "${i// /}" == "#"* ]] && continue

		brene_sus_path_loop "${i}"
	done < "${PERSISTENT_DIR}/custom_sus_path_loop.txt"
fi

# Load custom_kernel_umount.txt
if [[ -e "${PERSISTENT_DIR}/custom_kernel_umount.txt" ]]; then
	while IFS= read -r i; do
		# Skip empty lines or comments
		[[ -z "${i// /}" || "${i// /}" == "#"* ]] && continue

		brene_kernel_umount "${i}"
	done < "${PERSISTENT_DIR}/custom_kernel_umount.txt"
fi

# Load custom_open_redirect.txt: "<path> <new path> <uid scheme>" per line
if [[ -e "${PERSISTENT_DIR}/custom_open_redirect.txt" ]]; then
	while read -r path new_path uid_scheme; do
		# Skip empty lines or comments
		[[ -z "${path}" || "${path}" == "#"* ]] && continue

		brene_open_redirect "${path}" "${new_path}" "${uid_scheme}"
	done < "${PERSISTENT_DIR}/custom_open_redirect.txt"
fi

# Load custom_sus_kstat.txt
# Root tools touch /debug_ramdisk, so its recent timestamp gives root away; show apps the
# untouched 2009-01-01 date like the rest of the system. Every ROM, when turned on.
if [[ "${config_old_debug_ramdisk_time}" == "1" ]]; then
	brene_sus_kstat "/debug_ramdisk"
fi

if [[ -e "${PERSISTENT_DIR}/custom_sus_kstat.txt" ]]; then
	while IFS= read -r i; do
		# Skip empty lines or comments
		[[ -z "${i// /}" || "${i// /}" == "#"* ]] && continue

		brene_sus_kstat "${i}"
	done < "${PERSISTENT_DIR}/custom_sus_kstat.txt"
fi

# Load custom_sus_path_uid_filter.txt (needs a SUSFS binary with set_sus_path_uid_filter)
# INFO: set_sus_path_uid_filter takes the whole list at once, comma separated, and each call
#         replaces the previous one. Calling it per line kept only the last package, so the
#         lines are joined first. The WebUI writes one package per line; BRENE's single
#         comma-separated line still works.
if [[ -e "${PERSISTENT_DIR}/custom_sus_path_uid_filter.txt" ]]; then
	packages=$(awk '{gsub(/[ \t\r]/, "")} $0 != "" && $0 !~ /^#/ {gsub(/,+/, ","); sub(/^,/, ""); sub(/,$/, ""); if ($0 != "") pkg = pkg (pkg ? "," : "") $0} END {print pkg}' \
		"${PERSISTENT_DIR}/custom_sus_path_uid_filter.txt")
	[[ -n "${packages}" ]] && ${SUSFS_BIN} set_sus_path_uid_filter "${packages}"
fi

#### Hide the mmapped real file from various maps in /proc/self/, effective only for processes that are marked umounted with uid >= 10000 ####
## - *Please note that it is better to do it in boot-completed starge
##   Since some target path may be mounted by ksu, and make sure the
##   target path has the same dev number as the one in global mnt ns,
##   otherwise the sus map flag won't be seen on the umounted proocess.
## - *Besides, if the source files get umounted and stay only in like zygote's memory maps,
##   then it will not work as well since sus_map checks for real file's inode.
## - To debug the namespace issue, users can do this in a root shell:
##   1. Find the pid and uid of a opened umounted app by running
##      ps -enf | grep myapp
##   2. cat /proc/<pid_of_myapp>/maps | grep "<added/sus_map/path>"'
##   3. In other root shell, run
##      cat /proc/1/mountinfo | grep "<added/sus_map/path>"'
##   4. Finally compare the dev number with both output and see if they are consistent,
##      if so, then it should be working, but if not, then the added sus_map path
##      is probably not working, and you have to find out which mnt ns the dev number
##      from step 2 belongs to, and add the path from that mnt ns:
##         busybox nsenter -t <pid_of_mnt_ns_the_target_dev_number_belongs_to> -m ksu_susfs add_sus_map <target_path>
## Hide some zygisk modules ##
# brene_sus_map /data/adb/modules/my_module/zygisk/arm64-v8a.so

#### Adding sus mounts to umount list via built-in KernelSU kernel umount (not via add_try_umount from old susfs) ####
# cat <<EOF >/dev/null
# ## Don't forget to notify KernelSU that all ksu modules all mounted and ready ##
# /data/adb/ksu/bin/ksud kernel notify-module-mounted

# ## This is just an example to add the sus mounts to kernel umount ##
# if [ ! -f "/data/adb/susfs_no_auto_add_kernel_umount" ]; then
# 	cat /proc/1/mountinfo | grep -E "^2[0-9]{9,} .*$|KSU" | awk '{print $5}' | while read -r LINE; do /data/adb/ksu/bin/ksud kernel umount add --flags 2 "${LINE}" 2>/dev/null; done
# fi
# EOF

# Hide framework-res.apk
if [[ "${config_hide_framework_res_apk}" == "1" ]]; then
	find /system -iname "*framework-res.apk" | while read -r path; do
		brene_sus_map "${path}"
	done
fi

# (runs once /storage/emulated/0/Android is accessible, as in BRENE v0.0.77)
# Remove Custom ROM Properties
if [[ "${config_rom_props}" == "1" ]]; then
	resetprop | grep -iE "${CUSTOM_ROM_NAMES}" | awk -F'[][]' '{print $2}' | while read -r prop; do
		# INFO: Never delete the build identity: an empty ro.build.fingerprint or product name
		#         gives a device away far more than the ROM name in it. "Clean build identity"
		#         rewrites these instead.
		case "${prop}" in
			ro.build.fingerprint | ro.*.build.fingerprint | ro.build.description | ro.build.flavor | \
				ro.build.display.id | ro.build.product | ro.build.version.incremental | \
				ro.*.build.version.incremental | ro.product.name | ro.product.*.name) continue ;;
		esac
		resetprop -d "${prop}"
	done

	resetprop -d "ro.modversion"
fi

# Remove Play Integrity Fix Properties
if [[ "${config_pif_props}" == "1" ]]; then
	resetprop | grep -iE "pihook|pixelprops|spoof" | awk -F'[][]' '{print $2}' | while read -r prop; do
		resetprop -d -p "${prop}"
	done
fi

# Spoof Android Verified Boot Hash Property
if [[ "${config_spoof_verified_boot_hash}" != '' ]]; then
	resetprop_n "ro.boot.vbmeta.digest" "${config_spoof_verified_boot_hash}"
fi

# Fix /data/local/tmp Inconsistencies
if [[ "${config_fix_data_local_tmp_inconsistencies}" == "1" ]]; then
	target_folder="/data/local/tmp"

	mkdir -p "${target_folder}"
	chmod 0771 "${target_folder}"
	chown shell:shell "${target_folder}"
	chcon u:object_r:shell_data_file:s0 "${target_folder}"
	# add_sus_kstat_statically </path/of/file_or_directory> <ino> <dev> <nlink> <size> <atime> <atime_nsec> <mtime> <mtime_nsec> <ctime> <ctime_nsec> <blocks> <blksize>
	# ino -> %i, dev -> %d, nlink -> %h, atime -> %X, mtime -> %Y, ctime -> %Z, size -> %s, blocks -> %b, blksize -> %B
	# Example: stat -c %i <path>
	${SUSFS_BIN} add_sus_kstat_statically "${target_folder}" '100' 'default' 'default' '4096' 'default' 'default' 'default' 'default' 'default' 'default' '8' '4096'
fi

resetprop -c --force
# INFO: Refresh the date used by the security-patch spoof only after boot has settled
#         (BRENE ef9f963). The Safe Mode path above refreshes it itself before exiting.
update_config_date

# Hide third-party apps from UID enumeration via the priority/ioprio syscalls (getpriority,
# setpriority, ioprio_get, ioprio_set), which some apps abuse to list the installed/running
# apps. Needs a SuSFS kernel that supports the priority UID filter; on older kernels the
# command is simply ignored, so nothing breaks. HMA-OSS covers the userspace side. Off by default.
# INFO: set_priority_uid_filter replaces the previous list, so the two switches below are
#         one choice: "all apps with uid >= 10000" already covers the third-party apps.
if [[ "${config_hide_all_apps_with_uid_10000_and_above}" == "1" ]]; then
	packages=$(awk '$2 >= 10000 {pkg = pkg (pkg ? "," : "") $1} END {print pkg}' /data/system/packages.list 2>/dev/null)
	[[ -n "${packages}" ]] && ${SUSFS_BIN} set_priority_uid_filter "${packages}"
elif [[ "${config_hide_third_party_apps}" == "1" ]]; then
	packages=$(cmd package list packages -3 2>/dev/null | awk -F: '{out = out (out ? "," : "") $2} END {print out}')
	[[ -n "${packages}" ]] && ${SUSFS_BIN} set_priority_uid_filter "${packages}"
fi

# INFO: Publish a simple status NextWheel and NextZygisk can read, so they can show
#         NextSUSFS by name and whether it is actually working in this kernel.
#         kernel_state (read by the WebUI) is refreshed too: it was only written at install,
#         so flashing a SuSFS kernel later kept showing "no SuSFS".
susfs_ver=$(${SUSFS_BIN} show version 2>/dev/null)
if [[ "${susfs_ver}" == "v2"* ]]; then
	echo "working" > "${PERSISTENT_DIR}/status"
	echo "ok" > "${PERSISTENT_DIR}/kernel_state"
elif [[ "${susfs_ver}" == "v1"* ]]; then
	echo "old" > "${PERSISTENT_DIR}/status"
	echo "old" > "${PERSISTENT_DIR}/kernel_state"
else
	echo "no_kernel" > "${PERSISTENT_DIR}/status"
	echo "no_kernel" > "${PERSISTENT_DIR}/kernel_state"
fi

if [[ "${config_brene_logs}" == "1" ]]; then
	echo "boot-completed.sh ✅" >> "${PERSISTENT_DIR}/log.txt"
fi
