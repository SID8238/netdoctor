/**
 * IP and Subnet validation algorithms for NetDoctor
 */

/**
 * Convert an IPv4 dotted-decimal string to a 32-bit unsigned integer
 * @param {string} ip
 * @returns {number}
 */
function ipToInt(ip) {
  if (typeof ip !== 'string') return 0;
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return 0;

  return (
    ((parseInt(parts[0], 10) << 24) |
      (parseInt(parts[1], 10) << 16) |
      (parseInt(parts[2], 10) << 8) |
      parseInt(parts[3], 10)) >>>
    0
  );
}

/**
 * Convert a 32-bit unsigned integer to an IPv4 dotted-decimal string
 * @param {number} intVal
 * @returns {string}
 */
function intToIp(intVal) {
  return [
    (intVal >>> 24) & 255,
    (intVal >>> 16) & 255,
    (intVal >>> 8) & 255,
    intVal & 255
  ].join('.');
}

/**
 * Validate IPv4 address format
 * @param {string} ip
 * @returns {boolean}
 */
function isValidIPv4(ip) {
  if (typeof ip !== 'string') return false;
  const trimmed = ip.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return false;

  for (const part of parts) {
    if (!/^\d+$/.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
    const num = Number(part);
    if (num < 0 || num > 255) return false;
  }

  return true;
}

/**
 * Validate subnet mask
 * A valid mask is contiguous 1-bits followed by 0-bits
 * @param {string} mask
 * @returns {boolean}
 */
function isValidSubnetMask(mask) {
  if (!isValidIPv4(mask)) return false;

  const intMask = ipToInt(mask);
  // An inverted subnet mask must be 2^k - 1 (e.g., 0x000000FF)
  const inverted = (~intMask) >>> 0;
  return ((inverted + 1) & inverted) === 0;
}

/**
 * Calculate network address for given IP and mask
 * @param {string} ip
 * @param {string} mask
 * @returns {string|null}
 */
function getNetworkAddress(ip, mask) {
  if (!isValidIPv4(ip) || !isValidIPv4(mask)) return null;
  const ipInt = ipToInt(ip);
  const maskInt = ipToInt(mask);
  const netInt = (ipInt & maskInt) >>> 0;
  return intToIp(netInt);
}

/**
 * Check if two IPs are in the same subnet
 * @param {string} ip1
 * @param {string} ip2
 * @param {string} mask
 * @returns {boolean}
 */
function areInSameSubnet(ip1, ip2, mask) {
  if (!isValidIPv4(ip1) || !isValidIPv4(ip2) || !isValidIPv4(mask)) return false;
  const net1 = getNetworkAddress(ip1, mask);
  const net2 = getNetworkAddress(ip2, mask);
  return net1 !== null && net1 === net2;
}

/**
 * Find duplicate IPs across nodes
 * @param {Array<Object>} nodes
 * @returns {Array<{ ip: string, nodeIds: Array<string> }>}
 */
function findDuplicateIPs(nodes) {
  if (!Array.isArray(nodes)) return [];

  const ipMap = new Map();
  for (const node of nodes) {
    if (node && node.ip && typeof node.ip === 'string') {
      const trimmedIp = node.ip.trim();
      if (trimmedIp) {
        if (!ipMap.has(trimmedIp)) {
          ipMap.set(trimmedIp, []);
        }
        ipMap.get(trimmedIp).push(node.id);
      }
    }
  }

  const duplicates = [];
  for (const [ip, nodeIds] of ipMap.entries()) {
    if (nodeIds.length > 1) {
      duplicates.push({ ip, nodeIds });
    }
  }

  return duplicates;
}

/**
 * Validate all IPs in a network and return array of detected issues
 * @param {Array<Object>} nodes
 * @returns {Array<{ nodeId: string, issue: string, detail: string }>}
 */
function validateNetworkIPs(nodes) {
  if (!Array.isArray(nodes)) return [];

  const issues = [];
  const duplicates = findDuplicateIPs(nodes);
  const dupMap = new Map();

  for (const dup of duplicates) {
    dupMap.set(dup.ip, dup.nodeIds);
  }

  for (const node of nodes) {
    if (!node || !node.id) continue;

    // Check for missing IP
    if (!node.ip || typeof node.ip !== 'string' || !node.ip.trim()) {
      issues.push({
        nodeId: node.id,
        issue: 'MISSING_IP',
        detail: 'Node does not have an IP address configured'
      });
      continue;
    }

    const ip = node.ip.trim();

    // Check valid IPv4 format
    if (!isValidIPv4(ip)) {
      issues.push({
        nodeId: node.id,
        issue: 'INVALID_IPV4',
        detail: `IP "${ip}" is not a valid IPv4 address`
      });
      continue;
    }

    // Check subnet mask validity
    const subnet = node.subnet ? node.subnet.trim() : '255.255.255.0';
    if (!isValidSubnetMask(subnet)) {
      issues.push({
        nodeId: node.id,
        issue: 'INVALID_SUBNET_MASK',
        detail: `Subnet mask "${subnet}" is invalid`
      });
      continue;
    }

    // Check network and broadcast address collisions
    const ipInt = ipToInt(ip);
    const maskInt = ipToInt(subnet);
    const netInt = (ipInt & maskInt) >>> 0;
    const invertedMask = (~maskInt) >>> 0;
    const bcastInt = (netInt | invertedMask) >>> 0;

    // Subnets with more than 2 hosts (mask !== 255.255.255.255 and !== 255.255.255.254)
    if (invertedMask > 1) {
      if (ipInt === netInt) {
        issues.push({
          nodeId: node.id,
          issue: 'NETWORK_ADDRESS_ASSIGNED',
          detail: `IP "${ip}" matches the subnet network address`
        });
      } else if (ipInt === bcastInt) {
        issues.push({
          nodeId: node.id,
          issue: 'BROADCAST_ADDRESS_ASSIGNED',
          detail: `IP "${ip}" matches the subnet broadcast address`
        });
      }
    }

    // Check duplicate IP assignment
    if (dupMap.has(ip)) {
      const otherNodes = dupMap.get(ip).filter((id) => id !== node.id);
      issues.push({
        nodeId: node.id,
        issue: 'DUPLICATE_IP',
        detail: `IP "${ip}" is also assigned to: ${otherNodes.join(', ')}`
      });
    }
  }

  return issues;
}

module.exports = {
  isValidIPv4,
  isValidSubnetMask,
  getNetworkAddress,
  areInSameSubnet,
  findDuplicateIPs,
  validateNetworkIPs
};
