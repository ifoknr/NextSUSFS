#!/bin/bash
# shellcheck disable=SC2154
MODDIR=${0%/*}
KSU_BIN=/data/adb/ksud
KSU_MODULES_DIR=/data/adb/modules
SUSFS_BIN=/data/adb/ksu/bin/susfs
PERSISTENT_DIR=/data/adb/nextsusfs
DEST_BIN_DIR=/data/adb/ksu/bin
CUSTOM_ROM_NAMES="lineage|infinity|evolution|crdroid|mistos|axion|pixelos|rising|lunaris|halcyon|havoc|alphadroid|bliss|calyx|derpfest|graphene|lmodroid|lumine|matrixx|clover|yaap|aospa"
# Restore the SuSFS binary if another module removed it (backup made at install time).
if [[ ! -x "${SUSFS_BIN}" && -f "${PERSISTENT_DIR}/susfs" ]]; then
	cp -pf "${PERSISTENT_DIR}/susfs" "${DEST_BIN_DIR}/susfs" && chmod 755 "${DEST_BIN_DIR}/susfs"
	ln -sf "${DEST_BIN_DIR}/susfs" "${DEST_BIN_DIR}/sus"       # For development
	ln -sf "${DEST_BIN_DIR}/susfs" "${DEST_BIN_DIR}/ksu_susfs" # For compatibility
fi
SUSFS_VARIANT=$(${SUSFS_BIN} show variant 2>/dev/null)

# Load utils
[[ -e "${MODDIR}/utils.sh" ]] && source "${MODDIR}/utils.sh"
# Load config
[[ -e "${PERSISTENT_DIR}/config.sh" ]] && source "${PERSISTENT_DIR}/config.sh"

# Clear logs
true > "${PERSISTENT_DIR}/log.txt"
true > "${PERSISTENT_DIR}/logs.txt"

# Start each boot with an empty property backup; the spoof helpers refill it with the
# real values before they change anything, so the WebUI can restore without a reboot.
true > "${PERSISTENT_DIR}/prop_backup.txt"

# Custom or stock ROM, read from the real props before anything below can change them.
detect_rom_type

# INFO: Boot-loop protection (Safe Mode).
#         post-fs-data runs on every boot; boot-completed only runs after a *successful*
#         boot and resets this counter. So if the counter reaches the limit it means the
#         last few boots never finished, and NextSUSFS may be the cause. In that case we
#         skip all hiding/spoofing this boot so the device can come up, and leave a marker
#         the WebUI reads to warn the user. A later successful boot clears it.
SAFE_MODE_LIMIT=3
boot_attempts=$(cat "${PERSISTENT_DIR}/boot_attempts" 2>/dev/null)
case "${boot_attempts}" in '' | *[!0-9]*) boot_attempts=0 ;; esac
boot_attempts=$((boot_attempts + 1))
echo "${boot_attempts}" > "${PERSISTENT_DIR}/boot_attempts"
if [[ "${boot_attempts}" -ge "${SAFE_MODE_LIMIT}" ]]; then
	echo "${boot_attempts}" > "${PERSISTENT_DIR}/safe_mode"
	echo "post-fs-data.sh ⏭️ Safe Mode (boot attempt ${boot_attempts}): hiding skipped this boot" >> "${PERSISTENT_DIR}/log.txt"
	exit 0
fi

# INFO: A kernel without SuSFS answers no version. Every SuSFS call below would then fail one
#         by one in this blocking stage, so point SUSFS_BIN at "false": they return at once
#         and log nothing. The property steps (resetprop) still run.
if [[ -z "$(${SUSFS_BIN} show version 2>/dev/null)" ]]; then
	SUSFS_BIN=false
	echo "post-fs-data.sh ⚠️ No SuSFS in this kernel: SuSFS steps skipped" >> "${PERSISTENT_DIR}/log.txt"
fi

# Clean the custom ROM build identity (fingerprint, build strings, product name) here,
# before zygote starts: apps read android.os.Build values that zygote caches at startup.
# Custom ROMs only, and only when the user turned it on.
if [[ "${config_clean_build_identity}" == "1" ]] && grep -q '^type=custom' "${ROM_TYPE_FILE}" 2>/dev/null; then
	clean_build_identity
	echo "post-fs-data.sh ✅ Cleaned custom ROM build identity" >> "${PERSISTENT_DIR}/log.txt"
fi

## Important Notes:
## - The following command can be run at other stages like service.sh, boot-completed.sh etc..,
## - This module is just an demo showing how to use ksu_susfs tool to commuicate with kernel
##

#### Spoof the stat of file/directory dynamically, effective only for processes that are marked umounted with uid >= 10000 ####
## Important Note:
##  - It is stronly suggested to use dynamically if the target path will be mounted
# cat <<EOF >/dev/null
# # First, clone the permission before adding to sus_kstat
# brene_clone_perm "$MODDIR/hosts" /system/etc/hosts

# # Second, before bind mount your file/directory, use 'add_sus_kstat' to add the path #
# ${SUSFS_BIN} add_sus_kstat '/system/etc/hosts'

# # Now bind mount or overlay your path #
# mount -o bind "$MODDIR/hosts" /system/etc/hosts

# # Finally use 'update_sus_kstat' to update the path again for the changed ino and device number #
# # update_sus_kstat updates ino, but blocks and size are remained the same as current stat #
# ${SUSFS_BIN} update_sus_kstat '/system/etc/hosts'

# # Or if you want to fully clone the stat value from the original stat, use update_sus_kstat_full_clone instead #
# #${SUSFS_BIN} update_sus_kstat_full_clone '/system/etc/hosts'
# EOF

#### Spoof the stat of file/directory statically, effective only for processes that are marked umounted with uid >= 10000 ####
## Important Note:
##  - It is suggested to use statically if you don't need to mount anything but simply change the stat of a target path
# cat <<EOF >/dev/null
# Usage: ksu_susfs add_sus_kstat_statically </path/of/file_or_directory> \
#                         <ino> <dev> <nlink> <size> <atime> <atime_nsec> <mtime> <mtime_nsec> <ctime> <ctime_nsec> \
#                         <blocks> <blksize>
# ${SUSFS_BIN} add_sus_kstat_statically '/system/framework/services.jar' 'default' 'default' 'default' 'default' '1230768000' '0' '1230768000' '0' '1230768000' '0' 'default' 'default'
# EOF

#### Redirect opened target path to user-defined path ####
# Please be reminded the following #
# 1. Both target_pathname and redirected_pathname must be existed before they can be added to kernel.
# 2. Users have to take care of the selinux permission for both target_pathname and redirected_pathname by themselves first.
## Set the permission of the redirected path first ##
# brene_clone_perm '/data/local/tmp/my_hosts' '/system/etc/hosts'
## Now add the target path and redirected path with pre-defined uid scheme to kernel ##
## *Run 'ksu_susfs add_open_redirect' for more details of <uid_scheme> ##
# ${SUSFS_BIN} add_open_redirect '/system/etc/hosts' '/data/local/tmp/my_hosts' '0'

#### Spoof /proc/cmdline or /proc/bootconfig, effective for all processes ####
# No root process detects it for now, and this spoofing won't help much actually #
# /proc/bootconfig #
# cat <<EOF >/dev/null
# FAKE_BOOTCONFIG=${MODDIR}/fake_bootconfig.txt
# cat /proc/bootconfig > ./fake_bootconfig.txt
# sed -i 's/^androidboot.bootreason.*$/androidboot.bootreason = "reboot"/g' ${FAKE_BOOTCONFIG}
# sed -i 's/^androidboot.vbmeta.device_state.*$/androidboot.vbmeta.device_state = "locked"/g' ${FAKE_BOOTCONFIG}
# sed -i 's/^androidboot.verifiedbootstate.*$/androidboot.verifiedbootstate = "green"/g' ${FAKE_BOOTCONFIG}
# sed -i '/androidboot.verifiedbooterror/d' ${FAKE_BOOTCONFIG}
# sed -i '/androidboot.verifyerrorpart/d' ${FAKE_BOOTCONFIG}
# ${SUSFS_BIN} set_cmdline_or_bootconfig ${FAKE_BOOTCONFIG}
# EOF

# /proc/cmdline #
# cat <<EOF >/dev/null
# FAKE_PROC_CMDLINE_FILE=${MODDIR}/fake_proc_cmdline.txt
# cat /proc/cmdline > ${FAKE_PROC_CMDLINE_FILE}
# sed -i 's/androidboot.verifiedbootstate=orange/androidboot.verifiedbootstate=green/g' ${FAKE_PROC_CMDLINE_FILE}
# sed -i 's/androidboot.vbmeta.device_state=unlocked/androidboot.vbmeta.device_state=locked/g' ${FAKE_PROC_CMDLINE_FILE}
# ${SUSFS_BIN} set_cmdline_or_bootconfig ${FAKE_PROC_CMDLINE_FILE}
# EOF

# Spoof /proc/cmdline or /proc/bootconfig
if [[ "${config_spoof_cmdline_or_bootconfig}" == "1" ]]; then
	if [[ "${SUSFS_VARIANT}" == "GKI" ]]; then
		FAKE_BOOTCONFIG="${PERSISTENT_DIR}/fake_bootconfig"

		cat /proc/bootconfig > "${FAKE_BOOTCONFIG}"
		sed -i 's/androidboot.warranty_bit = "1"/androidboot.warranty_bit = "0"/' "${FAKE_BOOTCONFIG}"
		sed -i 's/androidboot.verifiedbootstate = "orange"/androidboot.verifiedbootstate = "green"/' "${FAKE_BOOTCONFIG}"
		${SUSFS_BIN} set_cmdline_or_bootconfig "${FAKE_BOOTCONFIG}"
	else
		FAKE_CMDLINE="${PERSISTENT_DIR}/fake_cmdline"

		cat /proc/cmdline > "${FAKE_CMDLINE}"
		sed -i 's/androidboot.warranty_bit=1/androidboot.warranty_bit=0/' "${FAKE_CMDLINE}"
		sed -i 's/androidboot.verifiedbootstate=orange/androidboot.verifiedbootstate=green/' "${FAKE_CMDLINE}"
		${SUSFS_BIN} set_cmdline_or_bootconfig "${FAKE_CMDLINE}"
	fi
fi

#### Enable avc log spoofing to bypass 'su' domain detection via /proc/<pid> enumeration, effective for all processes ####
## disable it when users want to do some debugging with the permission issue or selinux issue ##
#ksu_susfs enable_avc_log_spoofing 0
if [[ "${config_enable_avc_log_spoofing}" == "1" ]]; then
	${SUSFS_BIN} enable_avc_log_spoofing 1
fi

#### Hide all sus mounts for NON-SU processes in this stage just to prevent zygote from caching them in memory ####
## This should be mainly applied if you have ReZygisk enabled but without TreatWheel module ##
## Or it is up to you to keep it enabled since su process can still see the mounts ##
if [[ "${config_hide_sus_mnts_for_non_su_procs}" == "1" ]]; then
	${SUSFS_BIN} hide_sus_mnts_for_non_su_procs 1
fi

# Spoof Uname
#### Spoof the uname, effective for all processes ####
# you can get your uname args by running 'uname {-r|-v}' on your stock ROM #
# pass 'default' to tell susfs to use the default value by uname #
# ${SUSFS_BIN} set_uname 'default' 'default'
if [[ "${config_spoof_uname}" == "1" ]]; then
	if [[ "${config_brene_logs}" == "1" ]]; then
		{
			echo ""
			echo "###########"
			echo "Spoof Uname"
			echo "###########"
		} >> "${PERSISTENT_DIR}/logs.txt"
	fi

	kernel_version=$(cat /proc/version | awk '{print $3}' | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+')
	uname_kernel_version="#1 SMP PREEMPT $(resetprop ro.build.date | tr -s ' ')"

	if [[ "${SUSFS_VARIANT}" == "GKI" ]]; then
		kmi=$(${KSU_BIN} boot-info current-kmi | cut -d'-' -f1)
		uname_kernel_release="${kernel_version}-${kmi}-$(shuf -i 1-9 -n 1)-g$(shuf -i 10000000-99999999 -n 1)-ab$(shuf -i 10000000-99999999 -n 1)" # e.g., "6.1.145-android14-9-g00000000-ab00000000"

		brene_set_uname "${uname_kernel_release}" "${uname_kernel_version}"
	else
		uname_kernel_release="${kernel_version}-g$(shuf -i 10000000-99999999 -n 1)" # e.g., "4.9.145-g00000000"

		brene_set_uname "${uname_kernel_release}" "${uname_kernel_version}"
	fi
fi

# Custom Spoof Uname
if [[ "${config_custom_spoof_uname}" == "1" ]]; then
	if [[ "${config_brene_logs}" == "1" ]]; then
		{
			echo ""
			echo "##################"
			echo "Custom Spoof Uname"
			echo "##################"
		} >> "${PERSISTENT_DIR}/logs.txt"
	fi

	brene_set_uname "${config_custom_uname_kernel_release}" "${config_custom_uname_kernel_version}"
fi

## Disable susfs kernel log ##
if [[ "${config_enable_log}" == "1" ]]; then
	${SUSFS_BIN} enable_log 1
elif [[ "${config_enable_log}" == "0" ]]; then
	${SUSFS_BIN} enable_log 0
fi

# Hide /system/addon.d Path
if [[ "${config_hide_addon_d}" == "1" ]]; then
	brene_sus_map "/system/addon.d"
	brene_sus_path_loop "/system/addon.d"
fi

# INFO: Zygote keeps framework files (such as org.lineageos.platform-res.apk) open, and
#         every app zygote it forks reopens them by path. Hiding such a path from apps
#         makes that reopen fail, and the app zygote aborts ("Failed open(...)"), so apps
#         that use an app zygote crash on launch. Framework files only get hidden from
#         memory maps.
# INFO: Files the app runtime reopens by path after Zygote forks. Hiding these from a path
#         (sus_path_loop) makes that reopen fail, so apps hang or crash on launch. They are
#         still removed from memory maps (brene_sus_map), which is where detectors look.
#         Covers: framework (zygote keeps it open); RRO overlay APKs and their idmaps, which
#         the resource system loads for every app; dalvik-cache and ART profiles, which the
#         runtime mmaps. This matters on overlay-heavy GSIs (crDroid, LineageOS, ...).
is_reopened_by_apps() {
	case "$1" in
		*/framework/*|*@framework@*) return 0 ;;
		*/overlay/*) return 0 ;;
		*/resource-cache/*) return 0 ;;
		*/dalvik-cache/*|*@classes.*) return 0 ;;
		*/misc/profiles/*) return 0 ;;
		# Installed app packages: an app (its own process, or another that binds to its
		#   provider/service) reopens these by path, so only hide them from memory maps.
		*/priv-app/*|*/app/*|*/data-app/*) return 0 ;;
		# Any loadable artifact the runtime mmaps by path.
		*.apk | *.jar | *.so | *.art | *.odex | *.vdex | *.dex) return 0 ;;
	esac
	return 1
}

# INFO: Config the OS and apps both parse: permission grants, privapp and default-permission
#         whitelists, package sysconfig, VINTF matrices, init .rc and sepolicy. add_sus_path
#         hides a path only from umounted apps (uid >= 10000), not from the system, so hiding
#         these returns ENOENT to apps like Play Services that open them and stalls or breaks
#         them, while buying nothing against the system. Never hide these by path; hand apps a
#         copy with the ROM-name lines removed (brene_clean_redirect) so the file is never
#         missing and never empty, and the system keeps reading the real one.
is_read_by_system() {
	case "$1" in
		*/etc/permissions/*) return 0 ;;
		*/etc/sysconfig/*) return 0 ;;
		*/etc/default-permissions/*) return 0 ;;
		*/etc/vintf/*) return 0 ;;
		*/etc/init/*.rc) return 0 ;;
		*/etc/selinux/*) return 0 ;;
	esac
	return 1
}

# Hide Gapps
# INFO: Same rules as "Hide Custom ROM Paths": always removed from memory maps, but files the
#         system reads or apps reopen by path are never hidden by path (that crashes apps).
if [[ "${config_hide_gapps}" == "1" ]]; then
	keyword="gapps"

	find /system /system_ext /vendor /product -iname "*${keyword}*" | while read -r path; do
		brene_sus_map "${path}"
		is_read_by_system "${path}" || is_reopened_by_apps "${path}" || brene_sus_path_loop "${path}"
	done

	find /data -maxdepth 1 -iname "*${keyword}*" | while read -r path; do
		brene_sus_map "${path}"
		brene_sus_path_loop "${path}"
	done

	find /data/misc /data/dalvik-cache /data/resource-cache -iname "*${keyword}*" | while read -r path; do
		brene_sus_map "${path}"
		is_reopened_by_apps "${path}" || brene_sus_path_loop "${path}"
	done
fi

# Hide Custom ROM Paths
if [[ "${config_hide_custom_rom_paths}" == "1" ]]; then
	for i in ${CUSTOM_ROM_NAMES//|/ }; do
		find /system /system_ext /vendor /product -iname "*${i}*" | while read -r path; do
			brene_sus_map "${path}"
			if is_read_by_system "${path}"; then
				brene_clean_redirect "${path}" "${CUSTOM_ROM_NAMES}"
			elif ! is_reopened_by_apps "${path}"; then
				brene_sus_path_loop "${path}"
			fi
		done

		find /data -maxdepth 1 -iname "*${i}*" | while read -r path; do
			brene_sus_map "${path}"
			brene_sus_path_loop "${path}"
		done
	done
fi

# Hide Custom ROM Paths (Extended)
if [[ "${config_hide_custom_rom_paths_2}" == "1" ]]; then
	for i in ${CUSTOM_ROM_NAMES//|/ }; do
		find /data/misc /data/dalvik-cache /data/resource-cache -iname "*${i}*" | while read -r path; do
			brene_sus_map "${path}"
			is_reopened_by_apps "${path}" || brene_sus_path_loop "${path}"
		done
	done
fi

# Hide Suspicious PTYs
if [[ "${config_hide_suspicious_pty}" == "1" ]]; then
	if [[ "${config_brene_logs}" == "1" ]]; then
		{
			echo ""
			echo "####################"
			echo "Hide Suspicious PTYs"
			echo "####################"
		} >> "${PERSISTENT_DIR}/logs.txt"
	fi

	for i in $(seq 0 5); do
		brene_sus_path_loop "/dev/pts/${i}"
	done
fi

# Spoof /system/etc/hosts
if [[ "${config_spoof_hosts}" == "1" ]]; then
	path=/system/etc/hosts

	# add_sus_kstat_statically </path/of/file_or_directory> <ino> <dev> <nlink> <size> <atime> <atime_nsec> <mtime> <mtime_nsec> <ctime> <ctime_nsec> <blocks> <blksize>
	# ino -> %i, dev -> %d, nlink -> %h, atime -> %X, mtime -> %Y, ctime -> %Z, size -> %s, blocks -> %b, blksize -> %B
	# Example: stat -c %i <path>
	${SUSFS_BIN} add_sus_kstat_statically "${path}" '100' 'default' 'default' '64' 'default' 'default' 'default' 'default' 'default' 'default' '1' '4096'
fi

## System Property Spoofing
# Spoof System Properties
if [[ "${config_spoof_system_properties}" == "1" ]]; then
	spoof_system_properties
fi
# Spoof Fingerprint Properties
if [[ "${config_spoof_fingerprint_properties}" == "1" ]]; then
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

if [[ "${config_brene_logs}" == "1" ]]; then
	echo "post-fs-data.sh ✅" >> "${PERSISTENT_DIR}/log.txt"
fi
